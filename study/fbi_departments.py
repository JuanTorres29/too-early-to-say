"""What the FBI's site has of each month in each department, kept as it was. The site has only its last version.

    python -m study.fbi_departments fetch [MINUTES]    adds the version that the site has now to data/fbi_departments.csv. It needs a key in FBI_KEY, free at https://api.data.gov/signup/
    python -m study.fbi_departments                    what is kept

It has the rapes of the departments of the national survey and those of the Crime Index: three years and what goes of this one, and from 2018 on in the first
version of the survey's. The site is asked for one department at a time and it is often busy, so a reading can stop halfway. The next one goes on from there.

Source: Crime Data Explorer, FBI, https://cde.ucr.cjis.gov, through https://api.usa.gov/crime/fbi/cde.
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

API = "https://api.usa.gov/crime/fbi/cde/summarized"
HERE = pathlib.Path(__file__).parent.parent / "data"
KEPT, INDEX = HERE / "fbi_departments.csv", HERE / "index_departments.csv"

# The departments of the national survey, with the names of the survey and the numbers that the FBI gives them
SURVEY = {
    "Albuquerque": "NM0010100", "Arlington": "TX2200100", "Atlanta": "GAAPD0000", "Aurora": "CO0010100", "Austin": "TX2270100", "Baltimore": "MDBPD0000",
    "Baltimore County": "MD0030100", "Boston": "MA0130100", "Buffalo": "NY0140100", "Charlotte-Mecklenburg": "NC0600100", "Chicago": "ILCPD0000",
    "Cincinnati": "OHCIP0000", "Cleveland": "OHCLP0000", "Columbus": "OHCOP0000", "Dallas": "TXDPD0000", "DeKalb County": "GA0440200", "Denver": "CODPD0000",
    "Detroit": "MI8234900", "El Paso": "TX0710200", "Fairfax County": "VA0290100", "Fort Worth": "TX2201200", "Fresno": "CA0100500", "Honolulu": "HI0020000",
    "Houston": "TXHPD0000", "Indianapolis": "INIPD0000", "Jacksonville": "FL0160000", "Kansas City": "MOKPD0000", "Las Vegas": "NV0020100", "Long Beach": "CA0194100",
    "Los Angeles": "CA0194200", "Los Angeles County": "CA0190000", "Louisville": "KY0568000", "Memphis": "TNMPD0000", "Mesa": "AZ0071700", "Miami": "FL0130600",
    "Miami-Dade": "FL0130000", "Milwaukee": "WIMPD0000", "Minneapolis": "MN0271100", "Montgomery County": "MD0160400", "Nashville": "TN0190100",
    "Nassau County": "NY0290000", "New Orleans": "LANPD0000", "New York": "NY0303000", "Newark": "NJNPD0000", "Oakland": "CA0010900", "Oklahoma City": "OK0550600",
    "Omaha": "NB0280200", "Orlando": "FL0480400", "Philadelphia": "PAPEP0000", "Phoenix": "AZ0072300", "Pittsburgh": "PAPPD0000", "Portland": "OR0260200",
    "Prince George's County": "MD0172100", "Raleigh": "NC0920100", "Sacramento": "CA0340400", "Salt Lake City": "UT0180300", "San Antonio": "TXSPD0000",
    "San Diego": "CA0371100", "San Francisco": "CA0380100", "San Jose": "CA0431300", "Seattle": "WASPD0000", "St. Louis": "MOSPD0000", "St. Louis County": "MO0950000",
    "Suffolk County": "NY0510100", "Tampa": "FL0290200", "Tucson": "AZ0100300", "Tulsa": "OK0720500", "Virginia Beach": "VA1280000", "Washington": "DCMPD0000",
    "Wichita": "KS0870300",
}


def ask(place, crime, since, until, key, waits=(10, 60, 300)):
    """An answer of the API about the country or about a department. When it is busy it breaks, or it says that it is forbidden, and some seconds later it answers."""
    request = urllib.request.Request(f"{API}/{place}/{crime}?from={since:%m-%Y}&to={until:%m-%Y}", headers={"User-Agent": "reading-notes/1.0", "X-Api-Key": key})
    for wait in (*waits, None):
        try:
            return json.load(urllib.request.urlopen(request, timeout=60))
        except (urllib.error.URLError, TimeoutError) as error:
            if wait is None or getattr(error, "code", 503) not in (403, *range(500, 600)):
                raise
            time.sleep(wait)


def version(answer):
    """The day that the site last changed its numbers."""
    return datetime.strptime(answer["cde_properties"]["last_refresh_date"]["UCR"], "%m/%d/%Y").date()


def months(answer):
    """The cases of each month in a department: {(year, month): cases}. When the department sent nothing, the site has a zero or leaves the month out."""
    some = [cases for name, cases in ((answer.get("offenses") or {}).get("actuals") or {}).items() if name.endswith(" Offenses") and not name.startswith("United States")]
    return {(int(when[3:]), int(when[:2])): n for when, n in some[0].items() if n is not None} if len(some) == 1 else {}


def load():
    """Every version that was kept: {day: {(number of the department, crime): {(year, month): cases}}}."""
    versions = {}
    if KEPT.exists():
        with open(KEPT, encoding="utf-8") as file:
            for row in csv.DictReader(file):
                year, month = map(int, row["since"].split("-"))
                counts = {(year + (month - 1 + k) // 12, (month - 1 + k) % 12 + 1): int(n) for k, n in enumerate(row["cases"].split()) if n != "-"}
                versions.setdefault(date.fromisoformat(row["version"]), {})[row["department"], row["crime"]] = counts
    return versions


def save(versions):
    """One row for each department in each version: its cases month by month, with a dash where the site had none."""
    with open(KEPT, "w", newline="", encoding="utf-8") as file:
        write = csv.writer(file, lineterminator="\n")
        write.writerow(["version", "department", "crime", "since", "cases"])
        for day in sorted(versions):
            for (some, crime), counts in sorted(versions[day].items()):
                if counts:
                    first, last = min(counts), max(counts)
                    every = [(year, month) for year in range(first[0], last[0] + 1) for month in range(1, 13) if first <= (year, month) <= last]
                    write.writerow([day, some, crime, "%d-%02d" % first, " ".join(str(counts.get(when, "-")) for when in every)])


def fetch(versions, key, minutes=30, crime="rape", answers=ask):
    """Adds the departments that are not here yet in the version that the site has now, those of the survey first. It stops after some minutes."""
    with open(INDEX, encoding="utf-8") as file:
        everyone = list(dict.fromkeys([*SURVEY.values(), *(row["id"] for row in csv.DictReader(file))]))
    today, end, last, silent = date.today(), time.monotonic() + 60 * minutes, None, []
    for some in everyone:
        if last and (some, crime) in versions.get(last, {}):
            continue
        if time.monotonic() > end:
            break
        try:
            answer = answers(f"agency/{some}", crime, date(today.year - 3, 1, 1), today, key, (10, 20, 30))
        except (urllib.error.URLError, TimeoutError):
            silent.append(some)
            continue
        last = version(answer)
        those = versions.setdefault(last, {})
        those[some, crime] = {**those.get((some, crime), {}), **months(answer)}
        time.sleep(3 if answers is ask else 0)
    here = sum(which == crime for _, which in versions.get(last, {}))
    print(f"Version of {last}: {here} of {len(everyone)} departments" + (f", and {len(silent)} did not answer" if silent else ""))
    return here == len(everyone)


if __name__ == "__main__":
    kept = load()
    if sys.argv[1:2] == ["fetch"] and os.environ.get("FBI_KEY"):
        fetch(kept, os.environ["FBI_KEY"], float(sys.argv[2]) if sys.argv[2:] else 30)
        save(kept)
    elif sys.argv[1:2] == ["fetch"]:
        print("There is no key for the FBI's site in FBI_KEY, so it is not read")
    for day, some in sorted(kept.items()):
        print(day, len(some), "departments, from", "%d-%02d" % min(min(counts) for counts in some.values()), "to", "%d-%02d" % max(max(counts) for counts in some.values()))
