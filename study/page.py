"""Leaves what the page draws in docs/data.json: the counts by half month, and the lines of the weekly reports.

    python -m study.page
"""
import csv
import json
from datetime import date

from .cities import CITIES
from .method import RELOADED, half_months, load


def series(cases, first, last, read):
    """For each year, how many cases were reported in each half month since its first of January. Zeros at the end are left out."""
    out = {}
    for year in range(first - 1, last + 1):
        counts = [cases.get((year, day), 0) for day in half_months(date(year, 1, 1), read)]
        counts[0] += sum(n for (happened, day), n in cases.items() if happened == year and day < date(year, 1, 1))     # a mistyped date
        while counts and not counts[-1]:
            counts.pop()
        out[year] = counts
    return out


def main():
    counts = load()
    with open("data/sources.csv", encoding="utf8") as file:
        sources = {row["city"]: row for row in csv.DictReader(file)}
    read = max(date.fromisoformat(row["read"]) for row in sources.values())
    cities = {}
    for city, c in CITIES.items():
        cities[city] = {"data": sources[city]["data"], "first": c["first"], "last": c["last"],
                        "crimes": {crime: series(counts[city, crime], c["first"], c["last"], read) for crime in c["crimes"]}}
    with open("results/comparisons.csv", encoding="utf8") as file:
        dots = [[r["city"], r["crime"], int(r["year"]), round(100 * float(r["read"]), 1), round(100 * float(r["now"]), 1)] for r in csv.DictReader(file)]
    with open("results/weekly.csv", encoding="utf8") as file:
        weeks = [[r["crime"], r["end"], int(r["printed"]), int(r["printed_before"]), int(r["printed_change"]), int(r["now"]), int(r["now_before"]), float(r["now_change"])]
                 for r in csv.DictReader(file) if r["window"] == "week"]
    with open("results/summary.json", encoding="utf8") as file:
        summary = json.load(file)
    with open("docs/data.json", "w", encoding="utf8", newline="\n") as file:
        json.dump({"read": str(read), "skip": [list(r) for r in RELOADED], "cities": cities, "dots": dots, "weeks": weeks, "summary": summary}, file, separators=(",", ":"))
        file.write("\n")


if __name__ == "__main__":
    main()
