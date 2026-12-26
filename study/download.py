"""Counts, in each city's portal, the cases of each crime by the year they happened and the half month they were reported.

    python -m study.download

Writes data/cities.csv, data/chicago_days.csv and data/sources.csv. No case is saved, only counts.
"""
import csv
import time
from collections import Counter
from datetime import date

from .cities import CITIES
from .portal import ask


def half_month(day):
    """The first day of the half month: the 1st or the 15th."""
    return day[:8] + ("01" if int(day[8:10]) < 15 else "15")


def city_counts():
    counts, sources = [], []
    for city, c in CITIES.items():
        for crime, where in c["crimes"].items():
            answer, updated = ask(c["domain"], c["id"], f"SELECT date_extract_y({c['happened']}) AS happened, date_trunc_ymd({c['reported']}) AS reported, count(*) AS cases "
                                  f"WHERE ({where}) AND {c['happened']} >= '{c['first'] - 1}-01-01' GROUP BY happened, reported LIMIT 200000")
            total = Counter()
            for row in answer:
                if row.get("happened") and row.get("reported"):
                    total[int(row["happened"]), half_month(row["reported"])] += int(row["cases"])
            counts += [(city, crime, happened, reported, cases) for (happened, reported), cases in sorted(total.items())]
            print(f"{city:17} {crime:8} {sum(total.values()):7} cases")
            time.sleep(1)
        sources.append((city, f"https://{c['domain']}/d/{c['id']}", updated, date.today()))
    return counts, sources


def chicago_days():
    """The two lines of the weekly report, by the day it happened. The police count by F.B.I. code, which also takes in the cases against children."""
    c = CITIES["Chicago"]
    answer, _ = ask(c["domain"], c["id"], "SELECT date_trunc_ymd(date) AS day, fbi_code AS code, count(*) AS cases WHERE fbi_code in('02','03') AND date >= '2023-12-01' GROUP BY day, code LIMIT 50000")
    return sorted((row["day"][:10], {"02": "sexual assault", "03": "robbery"}[row["code"]], int(row["cases"])) for row in answer)


def save(path, header, rows):
    with open(path, "w", newline="", encoding="utf8") as file:
        write = csv.writer(file, lineterminator="\n")
        write.writerow(header.split(","))
        write.writerows(rows)


if __name__ == "__main__":
    counts, sources = city_counts()
    save("data/cities.csv", "city,crime,happened,reported,cases", counts)
    save("data/chicago_days.csv", "day,crime,cases", chicago_days())
    save("data/sources.csv", "city,data,updated,read", sources)
