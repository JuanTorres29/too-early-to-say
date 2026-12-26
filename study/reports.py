"""Reads the weekly reports of the Chicago police (PDF) and writes what each one printed.

    python -m study.reports        (downloads them to downloads/, which stays out of the repository)

From week 13 of 2025 the reports count each case on the day it happened. In 2026 they changed their name.
"""
import csv
import pathlib
import re
import time
import urllib.error
import urllib.request
from datetime import datetime

import pdfplumber

SITE = "https://www.chicagopolice.org/wp-content/uploads/"
NAMES = {
    2025: ["1_PDFsam_CompStat-Public-2025-Week-{week}.pdf"],
    2026: ["1_PDFsam_Public-Safety-Report-Public-Version-2026-Week-{week}.pdf", "Public-Safety-Report-Public-Version-2026-Week-{week}_Part1.pdf"],
}
ROWS = {"sexual assault": "SEXUAL", "robbery": "ROBBERY"}
FOLDER = pathlib.Path("downloads")


def download():
    FOLDER.mkdir(exist_ok=True)
    for year, names in NAMES.items():
        for week in range(13 if year == 2025 else 1, 53):
            for name in names:
                path = FOLDER / f"{year}-{week:02}.pdf"
                if path.exists():
                    continue
                try:
                    request = urllib.request.Request(SITE + name.format(week=week), headers={"User-Agent": "Mozilla/5.0 (compatible; too-early-to-say/1.0)"})
                    body = urllib.request.urlopen(request, timeout=40).read()
                    if body[:4] == b"%PDF":
                        path.write_bytes(body)
                except urllib.error.HTTPError:
                    pass
                time.sleep(1)


def read(path):
    with pdfplumber.open(path) as pdf:
        words = pdf.pages[0].extract_words(x_tolerance=1.5)
    days = re.search(r"Week of\s+(\d+-\w+-\d+)\s+Through\s+(\d+-\w+-\d+)", " ".join(w["text"] for w in words))
    start, end = (datetime.strptime(day, "%d-%b-%y").date() for day in days.groups())
    for crime, label in ROWS.items():
        first = next(w for w in words if w["text"] == label)          # the first table; below there is another one
        middle = (first["top"] + first["bottom"]) / 2
        row = sorted((w["x0"], w["text"]) for w in words if abs((w["top"] + w["bottom"]) / 2 - middle) < 5 and re.fullmatch(r"-?[\d,]+%?", w["text"]))
        numbers = [text.replace(",", "") for _, text in row][:9]
        if len(numbers) == 9 and all(numbers[i].endswith("%") for i in (2, 5, 8)):
            yield [path.stem, start, end, crime, *(number.rstrip("%") for number in numbers)]
        else:
            print(path.stem, crime, "could not be read:", numbers)


if __name__ == "__main__":
    download()
    rows = [row for path in sorted(FOLDER.glob("*.pdf")) for row in read(path)]
    with open("data/chicago_reports.csv", "w", newline="") as file:
        write = csv.writer(file, lineterminator="\n")
        write.writerow("report,from,to,crime,week,week_before,week_change,month,month_before,month_change,year,year_before,year_change".split(","))
        write.writerows(rows)
    print(len(rows), "rows from", len({row[0] for row in rows}), "reports")
