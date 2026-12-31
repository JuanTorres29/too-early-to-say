"""The survey of the Major Cities Chiefs Association: what about 70 of the largest departments have counted, every three months.

    python -m study.survey fetch             the surveys of its page that are not here yet: adds them to data/survey.csv
    python -m study.survey read FOLDER       old ones, with the link of each file in sources.tsv: adds them too
    python -m study.survey                   each survey beside the one of a year earlier: results/survey.csv and docs/survey.json

A survey is kept only if its departments add up to the totals of its first page.
"""
import csv
import html
import json
import math
import pathlib
import random
import re
import statistics
import sys
import tempfile
import urllib.parse
from datetime import date
from functools import cache

from study import fbi_departments
from study.printed import FEW, a_day, enough, get, habit, shown, year_before

STATES = {
    "Albuquerque": "NM", "Arlington": "TX", "Atlanta": "GA", "Aurora": "CO", "Austin": "TX", "Baltimore": "MD", "Baltimore County": "MD", "Boston": "MA", "Buffalo": "NY",
    "Charlotte-Mecklenburg": "NC", "Chicago": "IL", "Cincinnati": "OH", "Cleveland": "OH", "Columbus": "OH", "Dallas": "TX", "DeKalb County": "GA", "Denver": "CO", "Detroit": "MI",
    "El Paso": "TX", "Fairfax County": "VA", "Fort Worth": "TX", "Fresno": "CA", "Honolulu": "HI", "Houston": "TX", "Indianapolis": "IN", "Jacksonville": "FL", "Kansas City": "MO",
    "Las Vegas": "NV", "Long Beach": "CA", "Los Angeles": "CA", "Los Angeles County": "CA", "Louisville": "KY", "Memphis": "TN", "Mesa": "AZ", "Miami": "FL", "Miami-Dade": "FL",
    "Milwaukee": "WI", "Minneapolis": "MN", "Montgomery County": "MD", "Nashville": "TN", "Nassau County": "NY", "New Orleans": "LA", "New York": "NY", "Newark": "NJ", "Oakland": "CA",
    "Oklahoma City": "OK", "Omaha": "NE", "Orlando": "FL", "Philadelphia": "PA", "Phoenix": "AZ", "Pittsburgh": "PA", "Portland": "OR", "Prince George's County": "MD", "Raleigh": "NC",
    "Sacramento": "CA", "Salt Lake City": "UT", "San Antonio": "TX", "San Diego": "CA", "San Francisco": "CA", "San Jose": "CA", "Seattle": "WA", "St. Louis": "MO", "St. Louis County": "MO",
    "Suffolk County": "NY", "Tampa": "FL", "Tucson": "AZ", "Tulsa": "OK", "Virginia Beach": "VA", "Washington": "DC", "Wichita": "KS",
}
SHERIFFS = {"Los Angeles County", "Jacksonville"}
CRIMES = ("murder", "rape", "robbery", "aggravated assault")         # in the order of its columns
STEADY = ("robbery", "aggravated assault")
NUMBER = r"(?:\d{1,3}(?:,\d{3})+|\d+)"
CELL = rf"(?:{NUMBER}|N/A)"

# Robberies and aggravated assaults hardly come in late. When last year's count of one of them moves more than this from one survey to the next,
# the department counts something else, or one of the two times it sent only a part, and nothing of it is compared.
MOVED = 0.10
# And late cases do not multiply a count of rapes by this, or divide it. Nor one of murders, but then only the murders are left out.
TIMES = 1.5
# A department can also change what it sends without a jump that large. The FBI's site has the cases of each month too, and it tells the two apart: once a count is a year old,
# it should have about the same part of the FBI's cases as the count of the year before had at that age. If last year's count of rapes moved by more than GREW, and that part
# moved the same way by more than SAME, the department sends something else. The part moves on its own too, because what the FBI gets also changes. In the counts that did
# not move from one survey to the next it went this far 5 times in 100 in each direction, and that is why it takes the two things.
GREW, SAME = 1.10, 1.25


def department(text):
    """The name without its state, its footnotes and the word police."""
    text = text.replace("‐", "-").replace("’", "'").replace("- ", "-")
    text = re.sub(r"\([^)]*\)|\bP ?o ?l ?i ?c ?e\b|\b(?:Metropolitan|Metro|Sheriff's|Dept|DC)\b|\b[A-Z]{2}\b|\s\d\b", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return {"New York City": "New York", "Baltimore City": "Baltimore"}.get(text, text)


def rows_of(page, through):
    """The rows of the United States in the text of a page: {(department, last day, crime): (this year, last year)}."""
    rows, here, some = {}, False, [re.sub(r"\s+", " ", line).strip() for line in page.split("\n")]
    for i, line in enumerate(some):
        if re.match(r"United States|Canada", line):
            here = line.startswith("United")
        found = re.match(rf"(.*?)((?:(?:^| ){CELL}){{8}})$", line)
        if not here or not found or re.fullmatch(r"(?:20\d\d ?){8}", line):
            continue
        name = found[1] if re.search("[a-z]", found[1]) else " ".join(some[i - 1:i] + some[i + 1:i + 2])       # a long name goes above and below its numbers
        counts = [None if n == "N/A" else int(n.replace(",", "")) for n in found[2].split()]
        rows.update({(department(name), through, crime): (counts[2 * k], counts[2 * k + 1]) for k, crime in enumerate(CRIMES) if None not in counts[2 * k:2 * k + 2]})
    return rows


def totals(first, year):
    """The totals of the United States on the first page: a table beside a drawing, so each line may have words of both."""
    top = first.split("Canada")[0]
    found = {crime: re.search(rf"{word} (?!(?:{year}|{year - 1})\b)({NUMBER}) ({NUMBER})\b", top) for crime, word in {"murder": "Homicide", "rape": "Rape", "robbery": "Robbery"}.items()}
    found["aggravated assault"] = re.search(rf"^({NUMBER}) ({NUMBER})\b[^\n]*\n(?:Assault|Aggravated)", top, re.M) or re.search(rf"Aggravated[^\n]*\n({NUMBER}) ({NUMBER})\b", top)
    return {crime: tuple(int(n.replace(",", "")) for n in match.groups()) for crime, match in found.items() if match}


def wrong(rows, printed):
    """What does not add up. A survey left a department out of its totals and others have a digit wrong, so they may be 2% apart."""
    some = [f"who is {name}?" for name in sorted({name for name, _, _ in rows} - STATES.keys())]
    for crime in CRIMES:
        added = [sum(counts[k] for (_, _, c), counts in rows.items() if c == crime) for k in (0, 1)]
        if crime not in printed or any(abs(a - b) > 0.02 * b for a, b in zip(added, printed[crime])):
            some.append(f"{crime}: the departments add up to {added} and the first page says {printed.get(crime)}")
    return some


def read(path):
    """The last day that a survey covers, the day it was published, its rows and what does not add up."""
    import pdfplumber
    with pdfplumber.open(path) as pdf:
        first, *rest = [page.extract_text() or "" for page in pdf.pages]
    month, day, year = re.search(r"January 1 to (\w+) (\d+), (\d{4})", first).groups()
    through = a_day(f"{month} {day}, {year}")
    rows = {}
    for page in rest:
        rows.update(rows_of(page, through))
    return through, a_day(re.findall(r"[A-Z][a-z]+ \d{1,2}, \d{4}", first)[-1]), rows, wrong(rows, totals(first, through.year))


# --- What is kept: data/survey.csv (the counts) and data/survey_reports.csv (where each survey is, and the day that it was read) ---

ROWS, REPORTS = pathlib.Path("data/survey.csv"), pathlib.Path("data/survey_reports.csv")
PAGE = "https://majorcitieschiefs.com/resources/"


def load():
    if not ROWS.exists():
        return {}, {}
    with open(ROWS, encoding="utf-8") as file:
        rows = {(row["department"], date.fromisoformat(row["through"]), row["crime"]): (int(row["this_year"]), int(row["last_year"])) for row in csv.DictReader(file)}
    with open(REPORTS, encoding="utf-8") as file:
        reports = {date.fromisoformat(row["through"]): (row["report"], row["published"], row["read"]) for row in csv.DictReader(file)}
    return rows, reports


def add(path, link, rows, reports):
    """Adds a survey. A corrected one takes the place of the first, whose link stays behind the new one so that it is not read again."""
    through, published, new, bad = read(path)
    print(f"through {through}, published {published}: {len({key[0] for key in new})} departments", bad or "")
    if bad:
        return False
    for key in [key for key in rows if key[1] == through]:
        del rows[key]
    rows.update(new)
    reports[through] = " ".join(dict.fromkeys([link, *reports.get(through, ("",))[0].split()])), str(published), str(date.today())
    return True


def save(rows, reports):
    for path, head, some in ((ROWS, "department,through,crime,this_year,last_year", [[*key, *rows[key]] for key in sorted(rows)]), (REPORTS, "through,report,published,read", [[key, *reports[key]] for key in sorted(reports)])):
        with open(path, "w", newline="", encoding="utf-8") as file:
            write = csv.writer(file, lineterminator="\n")
            write.writerow(head.split(","))
            write.writerows(some)


def fetch(rows, reports):
    """The surveys that its page links and that are not here. The page keeps the ones of this year, and only the last one of each year before."""
    known, good = {link for some, *_ in reports.values() for link in some.split()}, True
    for link in dict.fromkeys(re.findall(r'href="([^"]+Violent-Crime-Report-20\d\d-and-20\d\d[^"]*\.pdf)"', html.unescape(get(PAGE).decode("utf-8", "replace")))):
        if link in known or int(re.search(r"Report-(\d{4})", link)[1]) < max(reports).year:
            continue
        with tempfile.TemporaryDirectory() as folder:
            path = pathlib.Path(folder) / "survey.pdf"
            path.write_bytes(get(urllib.parse.urljoin(PAGE, link)))
            good &= add(path, link, rows, reports)
    return good


# --- Each survey beside the one of a year earlier ---

def pairs(rows):
    for (name, through, crime), (this, last) in sorted(rows.items()):
        then, before_that = rows.get((name, year_before(through), crime), (0, 0))
        if last and then:
            yield dict(department=name, crime=crime, through=through, this_year=this, last_year=last, last_year_then=then, before_that=before_that, printed=this / last - 1, same_age=this / then - 1, grew=last / then - 1)


def moved(some, limit=MOVED):
    """The departments of each survey whose robberies or aggravated assaults of last year are not the ones that they had sent."""
    return {(pair["through"], pair["department"]): pair for pair in some if pair["crime"] in STEADY and abs(pair["grew"]) > limit}


@cache
def seen():
    """The rapes that the FBI has of the departments of the survey, in each version that was kept, the oldest one first: [(day, {department: {(year, month): cases}})]."""
    return [(day, {name: some[number, "rape"] for name, number in fbi_departments.SURVEY.items() if (number, "rape") in some}) for day, some in sorted(fbi_departments.load().items())]


def of_the_fbi(pair):
    """The count of the year before last and the one of last year, each of them a year later, with what the FBI has of the same months: [(survey, FBI), (survey, FBI)].
    It is None if the FBI has a month with nothing. It takes the first version after the last day of the survey, so what is said of an old survey does not move with each new version."""
    year, last = pair["through"].year, pair["through"].month
    some = next((some for day, some in seen() if day > pair["through"]), seen()[-1][1] if seen() else {}).get(pair["department"], {})
    before, now = ([some.get((when, month)) for month in range(1, last + 1)] for when in (year - 2, year - 1))
    return [(pair["before_that"], sum(before)), (pair["last_year"], sum(now))] if pair["crime"] == "rape" and pair["before_that"] and all(before + now) else None


def resent(pair, same=SAME, grew=GREW):
    """Whether the FBI's numbers say that the count of last year moved because the department sends something else."""
    if not (found := of_the_fbi(pair)):
        return False
    (old, its), (new, theirs) = found
    part, count = math.log(new / theirs / (old / its)), math.log(pair["last_year"] / pair["last_year_then"])
    return part * count > 0 and abs(part) > math.log(same) and abs(count) > math.log(grew)


def jumped(pair, times=TIMES, same=SAME):
    return resent(pair, same) or (pair["crime"] == "rape" or pair["crime"] == "murder" and max(pair["last_year"], pair["last_year_then"]) >= FEW) and abs(math.log(pair["last_year"] / pair["last_year_then"])) > math.log(times)


def leaps(mine, rows, far):
    """The counts of last year that jumped from one time to the next, too far for late cases: {crime: [what it was, what the department had for all of that year]}. The ones that leave out the rest go first."""
    end = lambda pair: rows.get((pair["department"], date(pair["through"].year - 1, 12, 31), pair["crime"]), (None,))[0] if pair["through"].month < 12 else None
    return {pair["crime"]: [pair["last_year_then"], end(pair)] for pair in sorted(filter(far, mine), key=lambda pair: pair["crime"] not in ("rape", *STEADY))}


def compared(some, limit=MOVED, times=TIMES, same=SAME):
    """What counts the same thing in the two surveys, and the departments that are left out of each one. They are out for all the crimes, so that the totals of a survey are of the same departments."""
    out = moved(some, limit).keys() | {(pair["through"], pair["department"]) for pair in some if pair["crime"] == "rape" and jumped(pair, times, same)}
    return [pair for pair in some if (pair["through"], pair["department"]) not in out and not jumped(pair, times, same)], out


def add_up(some, through, crime):
    """How many departments, and their cases of this year, of last year as it stands now and of last year as it stood then."""
    part = [pair for pair in some if pair["through"] == through and pair["crime"] == crime]
    return [len(part), *(sum(pair[field] for pair in part) for field in ("this_year", "last_year", "last_year_then"))]


def before_that(some, through, crime):
    """The cases of the year before last in the same departments, as the survey of a year ago had them. It was the count to compare with then, so it says what was published a year ago, and what that change is now."""
    return sum(pair["before_that"] for pair in some if pair["through"] == through and pair["crime"] == crime)


def grown(some, through, crime):
    """In how many of those departments the count of last year is higher than the one that they had sent."""
    return sum(pair["last_year"] > pair["last_year_then"] for pair in some if pair["through"] == through and pair["crime"] == crime)


def quarters(good, crime):
    """The comparisons with enough cases, in the surveys to March, June, September and December."""
    return [[pair for pair in good if pair["crime"] == crime and pair["through"].month == month and min(pair["last_year"], pair["last_year_then"]) >= FEW] for month in (3, 6, 9, 12)]


def margin(some, through, crime, times=10_000):
    """How far the change moves if the departments are drawn again at random: 95 of every 100 draws fall between these two."""
    part, draw = [(pair["this_year"], pair["last_year_then"]) for pair in some if pair["through"] == through and pair["crime"] == crime], random.Random(1)
    changes = sorted(sum(this for this, _ in again) / sum(then for _, then in again) - 1 for again in (draw.choices(part, k=len(part)) for _ in range(times)))
    return changes[times // 40], changes[-times // 40]


def report(rows, reports):
    some = list(pairs(rows))
    good, out = compared(some)
    unlike, link = moved(some), {day: links.split()[0] for day, (links, *_) in reports.items()}
    with open("results/survey.csv", "w", newline="", encoding="utf-8") as file:
        write = csv.writer(file, lineterminator="\n")
        write.writerow("department,crime,through,this_year,last_year,last_year_as_sent_then,printed_change,same_age_change,last_year_grew,compared".split(","))
        for pair in some:
            write.writerow([pair["department"], pair["crime"], pair["through"], pair["this_year"], pair["last_year"], pair["last_year_then"], *(f"{pair[field]:.4f}" for field in ("printed", "same_age", "grew")),
                            "no" if (pair["through"], pair["department"]) in out or jumped(pair) else "yes"])
    surveys, places = [], []
    for day in sorted({pair["through"] for pair in some}):
        whole = {crime: [counts for (_, through, c), counts in rows.items() if (through, c) == (day, crime)] for crime in CRIMES}
        surveys.append(dict(through=str(day), report=link[day], published=[reports[day][1], reports[year_before(day)][1]], out=len([name for when, name in out if when == day]), crimes={crime: [*add_up(good, day, crime), grown(good, day, crime), before_that(good, day, crime)] for crime in CRIMES},
                            whole={crime: [len(counts), *map(sum, zip(*counts))] for crime, counts in whole.items()}))
    for name, day in ((name, day) for name in sorted({name for name, _, _ in rows}) for day in shown({through for place, through, _ in rows if place == name}, max(reports))):
        before = year_before(day)
        if (max(reports) - day).days > 190 or (name, before, "robbery") not in rows:          # it is not in the survey any more, or it is new
            continue
        crimes = {crime: [*rows[name, day, crime]] for crime in ("rape", "robbery", "aggravated assault", "murder") if (name, day, crime) in rows}
        mine = [pair for pair in some if (pair["department"], pair["through"]) == (name, day)]
        ago = {}
        for pair in mine:
            if (day, name) not in unlike and not jumped(pair):
                crimes[pair["crime"]] += [pair["last_year_then"], str(before)]
                if enough(pair):
                    ago[pair["crime"]] = pair["before_that"]
        leapt = leaps(mine, rows, lambda pair: jumped(pair) or pair["crime"] in STEADY and abs(pair["grew"]) > MOVED)
        for pair in mine:
            if resent(pair) and not jumped(pair, same=math.inf):          # it is only the FBI that says it, so the page says why
                leapt[pair["crime"]].append(of_the_fbi(pair))
        places.append(dict(name=name, state=STATES[name], who=f"the {name} {'sheriff' if name in SHERIFFS else 'police'}", through=str(day), report=link[day], before=[[str(before), link[before]]], crimes=crimes, ago=ago, moved=leapt, **(habit(good, name, day) if "rape" in ago else {}),
                           **({"whole": link[date(day.year - 1, 12, 31)]} if any(whole for _, whole, *_ in leapt.values()) else {})))
    # How much last year's count had grown, in tenths of a point: what the page knows of a report when nobody kept the one of a year ago.
    parts = {crime: quarters(good, crime) for crime in CRIMES}
    grew = {crime: [sorted(round(1000 * pair["grew"]) for pair in part) for part in some] for crime, some in parts.items()}
    many = {crime: [len({pair["department"] for pair in part}) for part in some] for crime, some in parts.items()}
    pathlib.Path("docs/survey.json").write_text(json.dumps(dict(surveys=surveys, places=places, grew=grew, departments=many), separators=(",", ":")) + "\n", encoding="utf-8")
    return some, good, surveys


if __name__ == "__main__":
    rows, reports = load()
    fine = True
    if sys.argv[1:2] == ["fetch"]:
        fine = fetch(rows, reports)
        save(rows, reports)
    elif sys.argv[1:2] == ["read"]:
        folder = pathlib.Path(sys.argv[2])
        for line in (folder / "sources.tsv").read_text(encoding="utf-8").splitlines():
            file, link = line.split("\t")
            fine &= add(folder / file, link, rows, reports)
        save(rows, reports)
    some, good, surveys = report(rows, reports)
    print(len(reports), "surveys,", len(some), "comparisons,", len(good), "that count the same thing")
    for crime in CRIMES:
        grew = [pair["grew"] for pair in good if pair["crime"] == crime and min(pair["last_year"], pair["last_year_then"]) >= FEW]
        print(f"{crime}: {len(grew)} with {FEW} cases or more; last year's count had grown in {sum(g > 0 for g in grew)} and gone down in {sum(g < 0 for g in grew)}, {statistics.median(grew):+.1%} in the middle one")
        for survey in surveys:
            many, this, last, then, _, ago = survey["crimes"][crime]
            print(f"  {survey['through']} {many} departments: {this:,} this year, {last:,} last year, {then:,} then | published {this / last - 1:+.1%}, beside what they had sent {this / then - 1:+.1%} | grew {last / then - 1:+.1%} | a year ago {then / ago - 1:+.1%}, now {last / ago - 1:+.1%}")
    print("rape, the last survey, if the departments are drawn again:", "from {:+.1%} to {:+.1%}".format(*margin(good, date.fromisoformat(surveys[-1]["through"]), "rape")))
    sys.exit(not fine)
