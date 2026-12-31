"""What the FBI's site has of each month in every agency of the country, kept as it was: one file for each version, data/fbi/DAY.csv.

    python -m study.fbi_everyone [MINUTES]    goes on with the version that the site has now. It needs a key in FBI_KEY, free at https://api.data.gov/signup/

They are the rapes of three years and what goes of this one. The site has only its last version, so nobody can ask it later what a small town had at first.
It gives one agency at a time and there are almost 20,000, so a version takes several readings, and each one goes on from where the last one stopped. The
departments of the page go first, and they are in data/fbi_departments.csv too. data/fbi/names.csv says which agency each number is.

Source: Crime Data Explorer, FBI, https://cde.ucr.cjis.gov, through https://api.usa.gov/crime/fbi/cde.
"""
import csv
import http.client
import os
import random
import sys
import threading
import time
import urllib.error
from concurrent.futures import ThreadPoolExecutor
from datetime import date

from study import fbi_departments
from study.fbi_departments import HERE, as_counts, as_text, ask, get, months, version

FOLDER = HERE / "fbi"
STATES = (
    "AK AL AR AZ CA CO CT DC DE FL GA HI IA ID IL IN KS KY LA MA MD ME MI MN MO MS MT NC ND NE NH NJ NM NV NY OH OK OR PA RI SC SD TN TX UT VA VT WA WI WV WY"
).split()
FIELDS = {"department": "ori", "name": "agency_name", "kind": "agency_type_name", "county": "counties", "state": "state_abbr"}
SLOW = 1  # seconds from one question to the next: the site allows ten in one second
SOON = (2, 4, 8, 15, 30)  # some days half of the questions fail and the next try is answered, so it is asked again at once


def rows(file):
    if not file.exists():
        return []
    with open(file, encoding="utf-8") as text:
        return list(csv.DictReader(text))


def write(file, fields, some):
    file.parent.mkdir(exist_ok=True)
    with open(file, "w", newline="", encoding="utf-8") as text:
        csv.writer(text, lineterminator="\n").writerows([fields, *some])


def load(day):
    """What is kept of a version: {number of the agency: {(year, month): cases}}, empty when the site had no months of it."""
    return {row["department"]: as_counts(row["since"], row["cases"]) for row in rows(FOLDER / f"{day}.csv")}


def save(day, here):
    write(FOLDER / f"{day}.csv", ["department", "since", "cases"], [[some, *as_text(counts)] for some, counts in sorted(here.items())])


def together(ask_one, all_of_them, slow, end=float("inf")):
    """Each question with its answer, six at a time and with some seconds from one to the next. There is no answer (None) when it fails or the time is up."""
    turn, lock = time.monotonic(), threading.Lock()

    def one(question):
        nonlocal turn
        if time.monotonic() > end:
            return None
        with lock:
            turn = max(turn + slow, time.monotonic())
            wait = turn - time.monotonic()
        time.sleep(max(0, wait))
        try:
            return ask_one(question)
        except (OSError, http.client.HTTPException, ValueError, KeyError, TypeError) as error:
            return {} if getattr(error, "code", None) == 404 else None  # the site does not know it, or it is left for the next reading

    with ThreadPoolExecutor(6) as several:
        yield from zip(all_of_them, several.map(one, all_of_them))


def names(key, again, answers=get, slow=SLOW):
    """The agencies of the site: {number: row of data/fbi/names.csv}. It asks for the states that are not there, or for all of them again. One that does not answer stays as it was."""
    here = {row["department"]: row for row in rows(FOLDER / "names.csv")}
    missing = [state for state in STATES if again or state not in {row["state"] for row in here.values()}]
    for state, counties in together(lambda state: answers(f"agency/byStateAbbr/{state}", key, SOON), missing, slow):
        if not counties:
            print(state, "did not answer")
            continue
        for some in (some for county in counties.values() for some in county):
            here[some["ori"]] = {ours: some.get(theirs) or "" for ours, theirs in FIELDS.items()}
    write(FOLDER / "names.csv", list(FIELDS), [[row[name] for name in FIELDS] for _, row in sorted(here.items())])
    return here


def left(known, here, seed):
    """The agencies that are missing: the departments of the page and then the rest in no order, so that those that never answer do not stop every reading."""
    first = [some for some in fbi_departments.followed() if some not in here]
    rest = sorted(set(known) - set(here) - set(first))
    random.Random(seed).shuffle(rest)
    return first + rest


def fetch(key, minutes=330, answers=ask, lists=get, slow=SLOW):
    """Adds the agencies that are not here yet in the version that the site has now, until the time is up."""
    today, end = date.today(), time.monotonic() + 60 * minutes
    question = lambda some, waits=SOON: answers(f"agency/{some}", "rape", date(today.year - 3, 1, 1), today, key, waits)
    try:
        day = version(question(fbi_departments.SURVEY["New York"], (10, 60, 300, *[600] * (int(minutes // 10) - 1))))  # some days the site is down for hours
    except OSError as error:
        return print("The site did not answer:", error)
    here, page = load(day), fbi_departments.load()
    known = names(key, not here, lists, slow)
    here.update({some: counts for (some, crime), counts in page.get(day, {}).items() if crime == "rape"})

    def read(some):
        answer = question(some)
        return months(answer) if version(answer) == day else None   # when the numbers change halfway, the next reading begins with the new ones

    try:
        for some, counts in together(read, left(known, here, str(today)), slow, end):
            if counts is not None:
                here[some] = counts
    finally:                                                        # hours of reading are not lost if something breaks
        save(day, here)
        page.setdefault(day, {}).update({(some, "rape"): here[some] for some in fbi_departments.followed() if here.get(some)})
        fbi_departments.save(page)
    print(f"Version of {day}: {len(here):,} of {len(set(known) | set(here)):,} agencies, {sum(1 for counts in here.values() if any(counts.values())):,} of them with some case")


if __name__ == "__main__":
    if os.environ.get("FBI_KEY"):
        fetch(os.environ["FBI_KEY"], float(sys.argv[1]) if sys.argv[1:] else 330)
    else:
        print("There is no key for the FBI's site in FBI_KEY, so it is not read")
