"""Seven cities, three crimes: what January said about the year that had just ended, and what the same data say now.

    python -m study.summary        (reads data/, writes results/comparisons.csv, results/settling.csv and results/summary.json)
"""
import csv
import json
import statistics as st
from datetime import date

from .cities import CITIES
from .method import MINIMUM, RELOADED, change, compare, half_months, load, on_record

FIELDS = "city,crime,year,read,same_age,now,year_count,before_count,before_then_count,year_now,before_now".split(",")


def comparisons(counts):
    for (city, crime), cases in counts.items():
        for year in range(CITIES[city]["first"], CITIES[city]["last"] + 1):
            c = compare(cases, year, date(year + 1, 1, 15))
            if min(c["year"], c["before"], c["before_now"]) < MINIMUM:
                continue
            fair = c["same_age"] if c["before_then"] >= MINIMUM and (city, year) not in RELOADED else None
            yield {"city": city, "crime": crime, "year": year, "read": c["read"], "same_age": fair, "now": c["now"], "year_count": c["year"],
                   "before_count": c["before"], "before_then_count": c["before_then"], "year_now": c["year_now"], "before_now": c["before_now"]}


def opposite(a, b):
    return (a < 0) != (b < 0)


def by_crime(rows):
    summary = {}
    for crime in ("rape", "fraud", "robbery"):
        group = [r for r in rows if r["crime"] == crime]
        fair = [r for r in group if r["same_age"] is not None]
        miss = [100 * (r["read"] - r["now"]) for r in group]
        summary[crime] = {"cities": len({r["city"] for r in group}), "comparisons": len(group), "too_low": sum(m < 0 for m in miss), "mean_miss": round(st.mean(miss), 2),
                          "largest": round(min(miss), 2), "smallest": round(max(miss), 2), "wrong_way": sum(opposite(r["read"], r["now"]) for r in group),
                          "fair_comparisons": len(fair), "fair_size": round(st.mean(abs(100 * (r["same_age"] - r["now"])) for r in fair), 2),
                          "fair_mean": round(st.mean(100 * (r["same_age"] - r["now"]) for r in fair), 2), "fair_wrong_way": sum(opposite(r["same_age"], r["now"]) for r in fair)}
    return summary


def settling(counts, last=2023):
    """How far the usual comparison still is from today's, by months since the year ended. Only years with three years or more behind them."""
    for crime in ("rape", "fraud", "robbery"):
        for months in (0.5, 3, 6, 9, 12, 18, 24):
            misses = []
            for (city, kind), cases in counts.items():
                if kind != crime:
                    continue
                for year in range(CITIES[city]["first"], min(last, CITIES[city]["last"]) + 1):
                    whole = int(months)
                    day = date(year + 1 + whole // 12, whole % 12 + 1, 1 if months == whole else 15)
                    c = compare(cases, year, day)
                    if min(c["year"], c["before"], c["before_now"]) >= MINIMUM and (city, year) not in RELOADED:
                        misses.append(100 * (c["read"] - c["now"]))
            yield {"crime": crime, "months": months, "comparisons": len(misses), "mean_miss": round(st.mean(misses), 2), "within_one_point": sum(abs(m) < 1 for m in misses), "largest": round(min(misses), 2)}


def write(path, rows, fields=None):
    rows = [{k: "" if v is None else round(v, 6) if isinstance(v, float) else v for k, v in r.items()} for r in rows]
    with open(path, "w", newline="", encoding="utf8") as file:
        table = csv.DictWriter(file, fields or rows[0].keys(), lineterminator="\n")
        table.writeheader()
        table.writerows(rows)


if __name__ == "__main__":
    counts = load()
    rows = list(comparisons(counts))
    write("results/comparisons.csv", rows, FIELDS)
    waits = list(settling(counts))
    write("results/settling.csv", waits)
    summary = by_crime(rows)
    summary["rape_by_city"] = {city: {"years": len(g), "mean_miss": round(st.mean(100 * (r["read"] - r["now"]) for r in g), 2), "wrong_way": sum(opposite(r["read"], r["now"]) for r in g)}
                               for city in CITIES if (g := [r for r in rows if r["city"] == city and r["crime"] == "rape"])}
    with open("results/summary.json", "w", encoding="utf8", newline="\n") as file:
        json.dump(summary, file, indent=1)
        file.write("\n")
    for crime in ("rape", "fraud", "robbery"):
        print(crime, summary[crime])
    print(summary["rape_by_city"])
    for w in waits:
        print(w)
