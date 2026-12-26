"""The weekly report of the Chicago police, line by line: the change it printed, and the change the same days show now.

    python -m study.weekly        (reads data/chicago_reports.csv and data/chicago_days.csv, writes results/weekly.csv)
"""
import csv
import statistics as st
from collections import defaultdict
from datetime import date, timedelta

from .summary import write

WINDOWS = {"week": 6, "month": 27, "year": None}


def a_year_before(day):
    return day.replace(year=day.year - 1)


def load_days(path="data/chicago_days.csv"):
    days = defaultdict(lambda: defaultdict(int))
    with open(path, encoding="utf8") as file:
        for row in csv.DictReader(file):
            days[row["crime"]][date.fromisoformat(row["day"])] = int(row["cases"])
    return days


def total(days, start, end):
    return sum(days[start + timedelta(i)] for i in range((end - start).days + 1))


def lines():
    days = load_days()
    with open("data/chicago_reports.csv", encoding="utf8") as file:
        for r in csv.DictReader(file):
            end = date.fromisoformat(r["to"])
            for window, length in WINDOWS.items():
                start = date(end.year, 1, 1) if length is None else end - timedelta(length)
                before = date(end.year - 1, 1, 1) if length is None else a_year_before(end) - timedelta(length)
                now, then = total(days[r["crime"]], start, end), total(days[r["crime"]], before, a_year_before(end))
                yield {"report": r["report"], "crime": r["crime"], "window": window, "end": end, "printed": int(r[window]), "printed_before": int(r[window + "_before"]),
                       "printed_change": int(r[window + "_change"]), "now": now, "now_before": then, "now_change": round(100 * (now / then - 1), 1)}


def describe(rows):
    sign = lambda values: {"fall": sum(v < 0 for v in values), "rise": sum(v > 0 for v in values), "same": sum(v == 0 for v in values)}
    pooled = lambda a, b: round(100 * (sum(r[a] for r in rows) / sum(r[b] for r in rows) - 1), 1)
    return {"reports": len(rows), "printed": sign([r["printed_change"] for r in rows]), "now": sign([r["now_change"] for r in rows]),
            "printed_median": st.median(r["printed_change"] for r in rows), "now_median": st.median(r["now_change"] for r in rows),
            "printed_total": pooled("printed", "printed_before"), "now_total": pooled("now", "now_before")}


if __name__ == "__main__":
    rows = list(lines())
    write("results/weekly.csv", rows)
    for crime in ("sexual assault", "robbery"):
        for window in WINDOWS:
            print(f"{crime:15} {window:6}", describe([r for r in rows if r["crime"] == crime and r["window"] == window]))
