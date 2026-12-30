"""What the FBI's site says of each month in the whole country, kept as it was. The site has only its last version.

    python -m study.fbi fetch          if there is a new version, adds it to data/fbi.csv. It needs a key in FBI_KEY, free at https://api.data.gov/signup/
    python -m study.fbi read FOLDER    the same from answers that are already on this computer: rape.json, robbery.json...
    python -m study.fbi                each month of the last version beside the same month of the year before: docs/fbi.json

Source: Crime Data Explorer, FBI, https://cde.ucr.cjis.gov, through https://api.usa.gov/crime/fbi/cde.
Its rates are the cases for every 100,000 people of the places whose departments sent something that month. A department that sent nothing does
not pull them down. One that sent only a part of the month does, and so do the cases that come in later. The site rounds them to two decimals,
so here they are worked out again from the cases, if the answer had them.
"""
import csv
import json
import os
import pathlib
import sys
import time
import urllib.error
import urllib.request
from datetime import date, datetime

from study import crime_index
from study.crime_index import write

API = "https://api.usa.gov/crime/fbi/cde/summarized/national"
CRIMES = {"rape": "rape", "robbery": "robbery", "aggravated-assault": "aggravated assault", "homicide": "murder"}                 # its names and the ones of this study
DRAWN = ("rape", "robbery")
COUNTRY = "United States Offenses"
KEPT = pathlib.Path("data/fbi.csv")


def ask(crime, since, until, key):
    """An answer of the API. At times it is busy for some seconds."""
    request = urllib.request.Request(f"{API}/{crime}?from={since:%m-%Y}&to={until:%m-%Y}", headers={"User-Agent": "reading-notes/1.0", "X-Api-Key": key})
    for wait in (10, 60, 300, None):
        try:
            return json.load(urllib.request.urlopen(request, timeout=60))
        except urllib.error.HTTPError as error:
            if error.code < 500 or wait is None:
                raise
            time.sleep(wait)


def months(answer):
    """The day of the version and, for each month, its rate, its cases and the people of the places that sent it: (day, {(year, month): (rate, cases, people)}).
    The answer about a single department has the rates of the country too, but not its cases."""
    rates, cases, people = answer["offenses"]["rates"][COUNTRY], answer["offenses"]["actuals"].get(COUNTRY, {}), answer["populations"]["participated_population"]["United States"]
    day = datetime.strptime(answer["cde_properties"]["last_refresh_date"]["UCR"], "%m/%d/%Y").date()
    return day, {(int(when[3:]), int(when[:2])): (n, cases.get(when), people[when]) for when, n in rates.items() if n is not None and people.get(when)}


def load():
    """Every version that was kept: {day: {crime: {(year, month): (rate, cases, people)}}}."""
    versions = {}
    if KEPT.exists():
        with open(KEPT, encoding="utf-8") as file:
            for row in csv.DictReader(file):
                year, month = map(int, row["month"].split("-"))
                versions.setdefault(date.fromisoformat(row["version"]), {}).setdefault(row["crime"], {})[year, month] = float(row["rate"]), int(row["cases"]) if row["cases"] else None, int(row["people"])
    return versions


def save(versions):
    write(KEPT, ["version", "crime", "month", "rate", "cases", "people"], ([day, crime, f"{year}-{month:02d}", *some] for day in sorted(versions) for crime in CRIMES.values() for (year, month), some in sorted(versions[day].get(crime, {}).items())))


def whole(version):
    return version.keys() == set(CRIMES.values()) and all(cases is not None for some in version.values() for _, cases, _ in some.values())


def fetch(versions, answers):
    """Adds the version that the site has now, if it is a new one, or if something was missing in what was kept of it, and all its crimes are of the same day."""
    read, days = {}, set()
    for asked, crime in CRIMES.items():
        answer = answers(asked)
        if answer is None:
            continue
        day, read[crime] = months(answer)
        days.add(day)
        if whole(versions.get(day, {})):
            print("Nothing new since", day)
            return
    if len(days) > 1:
        raise SystemExit("The site was changing its numbers while they were read. The next reading takes them")
    versions[day] = read
    print("New version:", day)


def rate(some):
    """Cases for every 100,000 people."""
    published, cases, people = some
    return published if cases is None else 1e5 * cases / people


def change(some, whens):
    """The rates of some months, added up, beside those of the same months of the year before."""
    return sum(rate(some[year, month]) for year, month in whens) / sum(rate(some[year - 1, month]) for year, month in whens) - 1


def index_months(crime, whens):
    """The same months in the last release of the Crime Index: only its departments that have every month."""
    rows, today, _, releases = crime_index.load()
    last = max(releases)
    inside = {name for name, through, which in rows if f"{through:%Y-%m}" == last and which == crime}
    whens = [when for when in whens if f"{when[0]}-{when[1]:02d}" <= last]
    every = {*whens, *((year - 1, month) for year, month in whens)}
    full = [some for (name, which), some in today.items() if which == crime and name in inside and every <= some.keys()]
    return last, len(full), {when: (sum(some[when] for some in full), sum(some[when[0] - 1, when[1]] for some in full)) for when in whens}


def report(versions):
    """The last 24 months that had ended the day of the last version, from January 2025 on: the index has no month to put beside the ones before."""
    day = max(versions)
    whens = [(year, month) for year in range(2025, day.year + 1) for month in range(1, 13) if (year, month) < (day.year, day.month)][-24:]
    out = dict(version=str(day), crimes={}, half={})
    for crime in DRAWN:
        some = versions[day][crime]
        last, many, beside = index_months(crime, whens)
        out["index"] = last
        out["crimes"][crime] = dict(departments=many, months=[[f"{year}-{month:02d}", *(n for when in ((year, month), (year - 1, month)) for n in (round(rate(some[when]), 4), some[when][2])), *beside.get((year, month), ())] for year, month in whens])
        out["half"][crime] = [[str(version), round(change(some[crime], [(2026, month) for month in range(1, 7)]), 4)] for version, some in sorted(versions.items()) if {(2025, 1), (2026, 6)} <= some.get(crime, {}).keys()]
    pathlib.Path("docs/fbi.json").write_text(json.dumps(out, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
    return out


if __name__ == "__main__":
    kept = load()
    if sys.argv[1:2] == ["read"]:
        fetch(kept, lambda crime: json.loads(path.read_text(encoding="utf-8")) if (path := pathlib.Path(sys.argv[2]) / f"{crime}.json").exists() else None)
    elif sys.argv[1:2] == ["fetch"] and os.environ.get("FBI_KEY"):
        today = date.today()
        fetch(kept, lambda crime: ask(crime, date(today.year - 3, 1, 1), today, os.environ["FBI_KEY"]))
    elif sys.argv[1:2] == ["fetch"]:
        print("There is no key for the FBI's site in FBI_KEY, so it is not read")
    save(kept)
    out = report(kept)
    for crime, some in out["crimes"].items():
        print(crime, "in the version of", out["version"], "and in", some["departments"], "departments of the index of", out["index"])
        for when, now, people, before, _, *index in some["months"]:
            print(f"  {when} {now:.2f} in {people:,} people, {now / before - 1:+.1%}" + (f" | the index {index[0] / index[1] - 1:+.1%}" if index else ""))
        print("  January to June 2026:", *(f"{day} {x:+.1%}" for day, x in out["half"][crime]))
