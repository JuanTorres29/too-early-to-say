"""The same comparison read on different days.

The usual one puts the year that just ended beside the year before, as both stand on the day of the reading. The
year before has had twelve more months to fill up. The fair one puts it beside the year before as it stood a year earlier.
"""
import csv
from collections import defaultdict
from datetime import date

MINIMUM = 50                                   # with fewer cases than this, chance decides
RELOADED = {("Chicago", 2016)}                 # Chicago loaded everything again in February 2016: no reading before that


def load(path="data/cities.csv"):
    counts = defaultdict(dict)
    with open(path, encoding="utf8") as file:
        for row in csv.DictReader(file):
            counts[row["city"], row["crime"]][int(row["happened"]), date.fromisoformat(row["reported"])] = int(row["cases"])
    return counts


def on_record(cases, year, day):
    """Cases that happened in a year and had been reported before a day, the 1st or the 15th of a month."""
    return sum(n for (happened, reported), n in cases.items() if happened == year and reported < day)


def change(new, old):
    return new / old - 1 if old else float("nan")


def compare(cases, year, day, today=date(2100, 1, 1)):
    """The change from the year before: as read on that day, at the same age, and as the data say today."""
    counts = {"year": on_record(cases, year, day), "before": on_record(cases, year - 1, day), "before_then": on_record(cases, year - 1, day.replace(year=day.year - 1)),
              "year_now": on_record(cases, year, today), "before_now": on_record(cases, year - 1, today)}
    return counts | {"read": change(counts["year"], counts["before"]), "same_age": change(counts["year"], counts["before_then"]), "now": change(counts["year_now"], counts["before_now"])}


def half_months(start, end):
    day = start
    while day <= end:
        yield day
        day = day.replace(day=15) if day.day == 1 else date(day.year + day.month // 12, day.month % 12 + 1, 1)
