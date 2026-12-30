"""The Crime Index: what more than 500 departments have counted, month by month. It keeps its old releases, so each one can stand beside the one of a year before.

    python -m study.crime_index fetch            the releases of its page that are not here yet: adds them to data/index.csv
    python -m study.crime_index read FOLDER      the same from files that are already on this computer
    python -m study.crime_index                  each release beside the one of a year before: results/index.csv and docs/index.json

Source: Crime Index, AH Datalytics, https://crimeindex.org, and the agency or state program behind each count. Its files have every month since 2017.
Here there are only totals of each department, from January to the month of the release, and the rapes and robberies of each month since 2024 in the last one.
"""
import calendar
import csv
import io
import json
import pathlib
import re
import sys
from datetime import date

from study.printed import FEW, enough, get, habit, month_end, shown, year_before
from study.survey import MOVED, TIMES, add_up, leaps

CRIMES = {"murder": "murder", "rape": "rape", "robbery": "robbery", "assault": "aggravated assault", "burglary": "burglary", "theft": "larceny", "motor": "car theft"}     # its names and the ones of this study
SHOWN = ("rape", "robbery", "aggravated assault", "murder", "burglary", "larceny", "car theft")
DRAWN = ("rape", "robbery")
SINCE = 2024                                             # the first comparison is of 2025, so the last release is asked for every month from here on
PAGE, METHOD = "https://crimeindex.org/download", "https://crimeindex.org/methodology"
FILE = re.compile(r"https://[^\"\\]+/archive/crime_(\d{4})(\d\d)(?:_\d+)?\.csv")
AGENCY = re.compile(r"[A-Z]{2}[0-9A-Z]{7}")              # the code that the FBI gives to a department. The other rows are states and the whole country
ROWS, TODAY, DEPARTMENTS, RELEASES = (pathlib.Path(f"data/index{end}.csv") for end in ("", "_today", "_departments", "_releases"))

NAMES = {"New York City": "New York", "Charlotte": "Charlotte-Mecklenburg", "Jacksonville Sheriff's Office County": "Jacksonville"}                                    # as in the national survey
COUNTY_POLICE = {"Nassau County, NY", "St. Louis County, MO", "St. Joseph County, IN"}                       # their codes end as those of the sheriffs
SOURCES = {"State UCR": "state", "Crime Data Explorer": "FBI"}                                                # and the rest comes from each department


# --- A release ---

def months(lines, since):
    """The counts of each department and month: {department: {(year, month): (counts, in its sample)}}. Some departments come twice, and they are kept only if both rows say the same."""
    table, twice, rows = {}, set(), csv.reader(lines)
    head = {name: k for k, name in enumerate(next(rows))}
    who, year, month, sample, *counts = (head[name] for name in ("id", "year", "month", "sample", *(f"{crime}_total" for crime in CRIMES)))
    for row in rows:
        if int(row[year]) >= since and AGENCY.fullmatch(row[who]):
            new = tuple(int(float(row[k])) if row[k] else None for k in counts), row[sample] in ("1", "1.0")
            if table.setdefault(row[who], {}).setdefault((int(row[year]), int(row[month])), new)[0] != new[0]:
                twice.add(row[who])
    return {name: some for name, some in table.items() if name not in twice}


def upto(some, year, month):
    """From January to a month: a number for each crime, or None if a month of it is missing."""
    counts = [some.get((year, m), ((None,) * len(CRIMES), False))[0] for m in range(1, month + 1)]
    return [None if None in column else sum(column) for column in zip(*counts)]


def totals(table, year, month):
    """What the release of a month has of each department that is in its sample that month: this year and last year, up to that month."""
    return {(name, month_end(year, month), crime): (this, last) for name, some in table.items() if some.get((year, month), (None, False))[1]
            for crime, this, last in zip(CRIMES.values(), upto(some, year, month), upto(some, year - 1, month)) if None not in (this, last)}


# --- What is kept ---

def load():
    """The totals of every release, the last release month by month, the departments and the link of each release."""
    if not ROWS.exists():
        return {}, {}, {}, {}
    rows, today = {}, {}
    with open(ROWS, encoding="utf-8") as file:
        for row in csv.DictReader(file):
            through = month_end(*map(int, row["release"].split("-")))
            rows.update({(row["id"], through, crime): (int(row[crime]), int(row[f"{crime}, last year"])) for crime in CRIMES.values() if row[crime]})
    with open(TODAY, encoding="utf-8") as file:
        for row in csv.DictReader(file):
            today[row["id"], row["crime"]] = {tuple(map(int, when.split("-"))): int(n) for when, n in row.items() if n and when not in ("id", "crime")}
    with open(DEPARTMENTS, encoding="utf-8") as file:
        departments = {row["id"]: (row["name"], row["state"], row["source"]) for row in csv.DictReader(file)}
    with open(RELEASES, encoding="utf-8") as file:
        releases = {row["release"]: (row["file"], row["read"]) for row in csv.DictReader(file)}
    return rows, today, departments, releases


def write(path, head, some):
    with open(path, "w", newline="", encoding="utf-8") as file:
        out = csv.writer(file, lineterminator="\n")
        out.writerow(head)
        out.writerows(some)


def save(rows, today, departments, releases):
    keys = sorted({(through, name) for name, through, _ in rows})
    write(ROWS, ["release", "id", *(text for crime in CRIMES.values() for text in (crime, f"{crime}, last year"))],
          ([f"{through:%Y-%m}", name, *(n for crime in CRIMES.values() for n in rows.get((name, through, crime), ("", "")))] for through, name in keys))
    whens = sorted({when for some in today.values() for when in some})
    write(TODAY, ["id", "crime", *(f"{year}-{month:02d}" for year, month in whens)], ([*key, *(today[key].get(when, "") for when in whens)] for key in sorted(today)))
    write(DEPARTMENTS, ["id", "name", "state", "source"], sorted([key, *some] for key, some in departments.items() if key in {name for _, name in keys}))
    write(RELEASES, ["release", "file", "read"], sorted([key, *some] for key, some in releases.items()))


def add(lines, year, month, link, rows, today, releases):
    """Adds a release. The newest one also says how each month since the first comparison stands now."""
    table = months(lines, min(SINCE, year - 1))
    new, release = totals(table, year, month), f"{year}-{month:02d}"
    print(f"{release}: {len({key[0] for key in new})} departments")
    rows.update(new)
    if release >= max(releases, default=""):
        today.clear()
        for k, crime in enumerate(CRIMES.values()):
            if crime in DRAWN:
                today.update({(name, crime): {when: counts[k] for when, (counts, _) in some.items() if counts[k] is not None} for name, some in table.items()})
    releases[release] = link, str(date.today())


def named(page):
    """The departments that its page of methods lists: {code: (name, state, where the index gets its counts)}."""
    listed = re.findall(r'\{"id":"([A-Z]{2}[0-9A-Z]{7})","name":"([^"]+)","state":"([A-Z]{2})",[^{}]*?"type":"([^"]+)"', page.replace('\\"', '"'))
    return {code: (NAMES.get(name, name.split(",")[0]), state, SOURCES.get(source, "department")) for code, name, state, source in listed}


def fetch(rows, today, departments, releases, open_file=None):
    """The releases that are not here. `open_file` takes them from this computer."""
    found = {f"{match[1]}-{match[2]}": match for match in FILE.finditer(get(PAGE).decode("utf-8", "replace"))}
    if not found:
        raise SystemExit("The page of the index has no releases, or it has changed")
    fresh = False
    for release in sorted(found.keys() - releases.keys()):
        match = found[release]
        lines = open_file(match[0].rsplit("/", 1)[1]) if open_file else io.StringIO(get(match[0]).decode("utf-8"))
        add(lines, int(match[1]), int(match[2]), match[0], rows, today, releases)
        fresh = True
    if fresh:
        departments.update(named(get(METHOD).decode("utf-8", "replace")))
        for name in sorted({name for name, _, _ in rows} - departments.keys()):             # it is not on its list any more, so nobody can pick it, but its cases count in the totals of that month
            print("no name:", name)
            departments[name] = "", name[:2], ""


# --- Each release beside the one of a year before ---

def pairs(rows):
    for (name, through, crime), (this, last) in sorted(rows.items()):
        if before := rows.get((name, year_before(through), crime)):
            yield dict(department=name, crime=crime, through=through, this_year=this, last_year=last, last_year_then=before[0], before_that=before[1])


def unlike(pair):
    """Whether the count of last year is too far from what it was for late cases. The limits are those of the national survey, but here there are towns too, and a handful of cases says nothing."""
    low, high = sorted((pair["last_year"], pair["last_year_then"]))
    if pair["crime"] in ("rape", "murder"):
        return high >= FEW and high > TIMES * low
    return low >= FEW and abs(pair["last_year"] / pair["last_year_then"] - 1) > MOVED


def compared(some):
    """What counts the same thing both times, and the departments that are left out of each release, with the count that says so. One that moves in rape, robbery or aggravated assault is out for every crime."""
    out = {(pair["through"], pair["department"]): pair for pair in some if pair["crime"] in ("rape", "robbery", "aggravated assault") and unlike(pair)}
    return [pair for pair in some if (pair["through"], pair["department"]) not in out and not unlike(pair)], out


def ended(good, today, through, crime):
    """What the last release has for the same departments and the same months: how many still have them all, and their cases of the year and of the year before."""
    kept = [0, 0, 0]
    for pair in good:
        if (pair["through"], pair["crime"]) == (through, crime):
            some = today.get((pair["department"], crime), {})
            years = [[some.get((year, month)) for month in range(1, through.month + 1)] for year in (through.year, through.year - 1)]
            if None not in years[0] + years[1]:
                kept = [kept[0] + 1, kept[1] + sum(years[0]), kept[2] + sum(years[1])]
    return kept


def sheriff(code, name, state):
    return name == "Jacksonville" or name.endswith(("County", "Parish")) and (code.endswith("0000") or state == "MI") and f"{name}, {state}" not in COUNTY_POLICE


def report(rows, today, departments, releases):
    some = list(pairs(rows))
    good, out = compared(some)
    days = sorted({pair["through"] for pair in some})
    table = {(day, crime): (add_up(good, day, crime), ended(good, today, day, crime) if crime in DRAWN else None) for day in days for crime in CRIMES.values()}
    write("results/index.csv", "release,crime,departments,this_year,last_year,last_year_as_it_was,printed_change,same_age_change,last_year_grew,departments_today,this_year_today,last_year_today,change_today".split(","),
          ([f"{day:%Y-%m}", crime, many, this, last, then, f"{this / last - 1:.4f}", f"{this / then - 1:.4f}", f"{last / then - 1:.4f}", *(now + [f"{now[1] / now[2] - 1:.4f}"] if now else [""] * 4)] for (day, crime), ((many, this, last, then), now) in table.items()))
    places, by_department, rapes = [], {}, {}
    for pair in some:
        by_department.setdefault(pair["department"], {}).setdefault(pair["through"], []).append(pair)
    alike = {(pair["department"], pair["through"], pair["crime"]) for pair in good}
    for pair in good:
        if pair["crime"] == "rape":
            rapes.setdefault(pair["department"], []).append(pair)
    for code, (name, state, source) in sorted(departments.items(), key=lambda item: item[1]):
        mine = by_department.get(code, {})
        if not name or not mine.keys() & set(days[-2:]):         # some state programs send theirs a month later. If a department left the index before that, its last counts there may have only a part
            continue
        for day in shown(mine, days[-1]):
            crimes, ago = {crime: [*rows[code, day, crime]] for crime in SHOWN if (code, day, crime) in rows}, {}
            for pair in mine[day]:
                if (code, day, pair["crime"]) in alike:
                    crimes[pair["crime"]].append(pair["last_year_then"])
                    if enough(pair):
                        ago[pair["crime"]] = pair["before_that"]
            moved = leaps(mine[day], rows, unlike)
            places.append(dict(name=name, state=state, through=str(day), source=source, crimes=crimes, ago=ago, **(habit(rapes.get(code, []), code, day) if "rape" in ago else {}), **({"sheriff": True} if sheriff(code, name, state) else {}), **({"moved": moved} if moved else {})))
    drawn = [dict(month=f"{day:%Y-%m}", **{crime: [*table[day, crime][0], *table[day, crime][1]] for crime in DRAWN}) for day in days]
    pathlib.Path("docs/index.json").write_text(json.dumps(dict(releases=drawn, out=len([name for day, name in out if day == days[-1]]), places=places), separators=(",", ":")) + "\n", encoding="utf-8")
    return some, good, table


if __name__ == "__main__":
    kept = load()
    if sys.argv[1:2] in (["fetch"], ["read"]):
        fetch(*kept, open_file=(lambda name: open(pathlib.Path(sys.argv[2]) / name, encoding="utf-8")) if sys.argv[1] == "read" else None)
        save(*kept)
    some, good, table = report(*kept)
    print(len(kept[3]), "releases,", len(some), "comparisons,", len(good), "that count the same thing")
    for crime in DRAWN:
        print(crime)
        for (day, which), ((many, this, last, then), now) in table.items():
            if which == crime:
                print(f"  {calendar.month_abbr[day.month]} {day.year} {many} departments: {this:,} / {last:,} / {then:,} | published {this / last - 1:+.1%}, beside the release of a year before {this / then - 1:+.1%} | grew {last / then - 1:+.1%}" + (f" | today {now[1] / now[2] - 1:+.1%} in {now[0]}" if now else ""))
