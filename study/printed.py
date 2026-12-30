"""Reads the reports that police departments print every week or every month, and keeps what each one said.

    python -m study.printed fetch             the newest report of each department: adds it to data/printed.csv
    python -m study.printed read FOLDER       old reports, one folder for each department: adds them too
    python -m study.printed                   each report beside the one of a year earlier: results/printed.csv and docs/printed.json

A row is kept only if the change that the report prints agrees with its own two counts.
"""
import calendar
import csv
import html
import json
import math
import pathlib
import re
import statistics
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from datetime import date, timedelta

NUMBER = re.compile(r"\*\*\*\.\*|N/?\.?C\.?|N/A|INF|--|-?\d[\d,]*(?:\.\d+)?\s?%?")
MONTHS = {name.lower(): i for i, name in enumerate(calendar.month_name) if name}
DAY = r"(\d{1,2}/\d{1,2}/\d{2,4}|[A-Z][a-z]+ \d{1,2}, ?\d{4})"

# What only one department's answer needs, for one crime or for all of them, by year: pieces of text, and the link of those that have one.
FILE = "https://www.arcgis.com/sharing/rest/content/items/{}/data"
TELLS = {"Baltimore": {2026: {
    "rape": [["The same happened in June. The report of ", None], ["June 20, 2026", FILE.format("30b825258a9147ed8fab8e87d3d26c28")], [", had 116 rapes and 137 for the same dates of 2025, down 15%. The one of ", None],
             ["June 21, 2025", FILE.format("b2e1d881735d48b78d9b2b0117a146c9")], [", had 116 too, with one more day. On December 30, ", None], ["the city’s open data", "https://www.arcgis.com/home/item.html?id=204beefe92a645d79fdf0969957bbdf8"],
             [" had 138 and 141 for the dates of the first one. It has not always gone this way: from 2022 to 2024, before the department changed what it counts, last year’s count of rapes went down when it was printed again.", None]],
    "all": [["The report says that its counts are preliminary, and that comparing them with those of an earlier report is “strictly prohibited.” Ask about that too before you print either change.", None]],
}}}

# For each department: the label of each row, where its numbers are (this year, last year, change) and how it says the day.
DEPARTMENTS = {
    "New York": dict(state="NY", every="week", at=(6, 7, 8), day=rf"Through\s+{DAY}", rows={
        "murder": r"Murder", "rape": r"Rape", "robbery": r"Robbery", "aggravated assault": r"Fel\. Assault", "burglary": r"Burglary",
        "larceny": r"Gr\. Larceny", "car theft": r"G\.L\.A\.", "total": r"TOTAL"}),
    "Los Angeles": dict(why="In 2026 the Los Angeles police changed how they count the rest, so those rows have nothing to stand beside.", state="CA", every="week", at=(6, 7, 8), day=rf"^{DAY} to {DAY}$", rows={
        "murder": r"HOMICIDE", "rape": r"RAPE", "robbery": r"ROBBERY", "aggravated assault": r"AGGRAVATED ASSAULTS", "violent": r"TOTAL PERSON CRIMES",
        "burglary": r"BURGLARY / BREAKING & ENTERING", "car theft": r"MOTOR VEHICLE THEFT", "larceny": r"LARCENY THEFT OFFENSES",
        "property": r"TOTAL PROPERTY CRIMES", "total": r"TOTAL PERSON & PROPERTY CRIMES"}),
    "San Francisco": dict(state="CA", every="month", at=(-2, -3, -1), pages=4, within="CITYWIDE", rows={
        "murder": r"Homicide", "rape": r"Rape", "robbery": r"Robbery", "aggravated assault": r"Assault", "burglary": r"Burglary",
        "car theft": r"Motor Vehicle Theft", "violent": r"TOTAL PART 1 VIOLENT CRIMES", "property": r"TOTAL PART 1 PROPERTY CRIMES", "total": r"TOTAL PART 1 CRIMES"}),
    "Washington": dict(calls={"rape": "sexual abuse cases", "aggravated assault": "assaults with a dangerous weapon"}, state="DC", every="day", at=(1, 0, 2), day=r"As of ([A-Z][a-z]+ \d{1,2}, ?\d{4})", rows={
        "murder": r"Homicide", "rape": r"Sex Abuse", "robbery": r"Robbery", "aggravated assault": r"Assault w/ ?a Dangerous Weapon", "burglary": r"Burglary",
        "car theft": r"Motor Vehicle Theft", "violent": r"Violent Crime - Total", "property": r"Property Crime - Total", "total": r"All Crime - Total"}),
    "Baltimore": dict(state="MD", every="week", at=(6, 7, 8), rows={
        "murder": r"(?:1-)?HOMICIDE", "rape": r"(?:2-RAPE|RAPE(?! \())", "robbery": r"(?:3-ROBBERY|ROBBERY TOTAL)", "aggravated assault": r"(?:4-AGGRAVATED|AGG\.) ASSAULT",
        "burglary": r"(?:5-)?BURGLARY", "larceny": r"LARCENY TOTAL", "total": r"GROUP A TOTAL"}),
    "Providence": dict(calls={"rape": "forcible sex offenses"}, state="RI", every="week", at=(7, 8, 9), day=rf"Through {DAY}", rows={
        "murder": r"Homicide", "rape": r"Sex Offenses, Forcible\*?", "robbery": [r"Robbery Other", r"Robbery W Firearm"],
        "aggravated assault": [r"Agg\. Assault", r"Agg\. Assault W Firearm"], "burglary": r"Burglary", "car theft": r"Motor Vehicle Theft"}),
    "Richmond": dict(state="VA", every="week", at=(5, 4, 7), day=rf"through {DAY}", pages=2, rows={
        "murder": r"09A Homicide Total", "rape": r"11A Rape Total", "robbery": [r"120 Robbery /Business Total", r"120 Robbery /Individual Total"],
        "aggravated assault": r"13A Aggravated Assault Total", "burglary": r"220 Burglary Total", "larceny": r"23 Larceny Total", "car theft": r"240 Auto Theft Total",
        "violent": r"Total for Violent Crimes", "property": r"Total for Property Crimes", "total": r"Grand Total Major Crimes"}),
    "Virginia Beach": dict(state="VA", every="week", at=[(9, 8, 10), (1, 0, 2)], day=rf"Period Ending {DAY}", rows={
        "murder": r"Homicide[\d²]?", "rape": r"Rape", "robbery": r"Robbery", "aggravated assault": r"Aggravated Assault", "violent": r"Total Violent Crime",
        "property": r"Total Property Crime", "total": r"Total Part I Crime"}),
    "Birmingham": dict(state="AL", every="week", at=(0, 1, 2), alone=True, day=r"as of ([A-Z][a-z]+ \d{1,2}, ?\d{4})", rows={
        "murder": r"(?:Total Homicide|Murder)", "rape": r"Rape", "robbery": r"Robbery", "aggravated assault": r"Agg\. Assaults", "violent": r"Total Violent",
        "burglary": r"Burglary", "property": r"Total Property", "total": r"Total Part I"}),
    "Detroit": dict(calls={"rape": "sexual assaults"}, state="MI", every="week", at=(0, 1, 3), after=r"YTD Comparison", rows={
        "murder": r"Criminal Homicide", "rape": r"Sex(?:ual)? Assault", "robbery": r"Robbery", "aggravated assault": r"Aggravated Assault", "burglary": r"Burglary",
        "larceny": r"Larceny", "car theft": r"Motor Vehicle Theft", "total": r"Part I Total"}),
    "Houston": dict(state="TX", every="month", at=(-3, -2, -1), rows={
        "murder": r"09A Murder and Non-Negligent Manslaughter", "rape": r"11A Rape", "robbery": r"120 Robbery", "aggravated assault": r"13A Aggravated Assault",
        "burglary": r"220 Burglary/Breaking and Entering", "violent": r"TOTAL CRIMES AGAINST PERSONS", "property": r"TOTAL CRIMES AGAINST PROPERTY"}),
    "Long Beach": dict(calls={"rape": "rapes and sexual assaults"}, state="CA", every="month", at=(4, 5, 7), rows={
        "murder": r"Murder", "rape": r"Rape / Sexual Assault", "robbery": r"Robbery", "aggravated assault": r"Aggravated Assault", "total": r"GRAND TOTAL"}),
    "Los Angeles County": dict(who="the Los Angeles County sheriff", keeps=True, state="CA", every="month", at=(1, 0, 2), rows={
        "murder": r"CRIMINAL HOMICIDE", "rape": r"(?:FORCIBLE )?RAPE", "robbery": r"ROBBERY", "aggravated assault": r"AGGRAVATED ASSAULT", "burglary": r"BURGLARY",
        "car theft": r"GRAND THEFT AUTO", "violent": r"VIOLENT CRIMES TOTAL", "property": r"PROPERTY CRIMES TOTAL", "total": r"PART I CRIMES TOTAL"}),
    "Boston": dict(calls={"rape": "rapes and attempted rapes"}, state="MA", every="week", rows={}),
    "Dallas": dict(state="TX", every="day", rows={}),
    "Chicago": dict(why="In 2026 the Chicago police raised their counts of sexual assaults and of aggravated batteries for all the years before, so what they count has changed and those rows have nothing to stand beside.",
                    calls={"rape": "criminal sexual assaults"}, state="IL", every="week", rows={}),
    "Oakland": dict(state="CA", every="week", rows={
        "murder": r"Homicide–187\(a\)PC", "rape": r"Rape", "robbery": r"Robbery", "aggravated assault": r"AggravatedAssault", "burglary": r"Burglary",
        "larceny": r"Larceny", "car theft": r"MotorVehicleTheft", "total": r"Total"}),
}


def lines(path, page=0, gap=3.0, space=1.5):
    """The words of a page, line by line."""
    import pdfplumber
    with pdfplumber.open(path) as pdf:
        if page >= len(pdf.pages):
            return []
        words = pdf.pages[page].extract_words(x_tolerance=space)
    found = []
    for word in sorted(words, key=lambda w: ((w["top"] + w["bottom"]) / 2, w["x0"])):
        middle = (word["top"] + word["bottom"]) / 2
        if found and abs(found[-1][0] - middle) <= gap:
            found[-1][1].append((word["x0"], word["text"]))
        else:
            found.append((middle, [(word["x0"], word["text"])]))
    return [" ".join(text for _, text in sorted(line)) for _, line in found]


def page_lines(path):
    """A web page, one line for each cell that is not a number, with the numbers that follow it."""
    text = pathlib.Path(path).read_text(encoding="utf-8", errors="replace")
    text = re.sub(r"(?is)<(script|style)[^>]*>.*?</\1>", " ", text)
    cells = [re.sub(r"\s+", " ", cell).strip() for cell in html.unescape(re.sub(r"<[^>]+>", "\n", text)).split("\n")]
    found = []
    for cell in filter(None, cells):
        if found and re.fullmatch(r"-?[\d,.]+\s?%?|N/?C|N/A", cell):
            found[-1] += " " + cell
        else:
            found.append(cell)
    return found


def numbers(text):
    return [re.sub(r"[,\s]", "", number) for number in NUMBER.findall(text)]


def a_day(text):
    if "/" in text:
        month, day, year = map(int, text.split("/"))
        return date(year + 2000 if year < 100 else year, month, day)
    month, day, year = re.match(r"([A-Za-z]+) (\d+), ?(\d+)", text).groups()
    return date(int(year), MONTHS[month.lower()], int(day))


def agrees(this, last, change):
    """Whether the change that was printed is the one of the two counts, as far as it was rounded. Some print an arrow instead of the sign."""
    if not last or not re.fullmatch(r"-?\d+(\.\d+)?%?", change):
        return False
    real, printed = 100 * (this / last - 1), float(change.rstrip("%"))
    return min(abs(real - printed), abs(-real - printed) if printed > 0 else 1000) <= (0.06 if "." in change else 0.56) + 0.0001


def take(found, at, label, alone=False):
    """This year, last year and the change in the first line that begins with the label. The place of the numbers may have changed."""
    first = None
    for line in found:
        match = re.match(label + r"(?=[\s*]|$)", line)
        if not match:
            continue
        rest = numbers(line[match.end():])
        if alone and len(rest) != 3:
            continue
        for this, last, change in at if isinstance(at, list) else [at]:
            try:
                counts = int(rest[this]), int(rest[last])
            except (IndexError, ValueError):
                continue
            printed = rest[change] if -len(rest) <= change < len(rest) else ""
            if len(rest) >= 10 and rest[8] == rest[6] and counts[1]:      # Los Angeles in 2025: this year is printed twice and its change is a drawing
                printed = f"{100 * (counts[0] / counts[1] - 1):.0f}%"
            if agrees(*counts, printed):
                return *counts, printed
            first = first or (*counts, printed)
        if first:
            return first


def read(name, path):
    """The day of a report and its rows: {crime: (this year, last year)}. What does not agree goes in the third value."""
    path = pathlib.Path(path)
    if name in SPECIAL:
        return SPECIAL[name](path)
    how = DEPARTMENTS[name]
    found = page_lines(path) if path.suffix == ".html" else []
    if not found:
        for page in range(how.get("pages", 1)):
            some = lines(path, page, gap=4.0 if name == "San Francisco" else 3.0)
            if how.get("within") and not any(how["within"] in line.upper() for line in some):
                continue
            found += some
    if name == "New York":          # numbers that touch each other in some of the files
        found = [re.sub(r"(?<=\d)(-\d+\.\d)", r" \1", re.sub(r"(\.\d{2})(?=[\d,]{5,})", r"\1 ", line)).replace(" - ", " ") for line in found]
    through = the_day(name, how, found, path)
    if "after" in how:
        start = next((i for i, line in enumerate(found) if re.search(how["after"], line)), None)
        found = found[start:] if start is not None else []
    kept, wrong = {}, []
    for crime, labels in how["rows"].items():
        parts = [take(found, how["at"], label, how.get("alone")) for label in (labels if isinstance(labels, list) else [labels])]
        if None in parts:
            continue
        if not all(agrees(*part) for part in parts):
            wrong.append((crime, parts))
            continue
        kept[crime] = sum(part[0] for part in parts), sum(part[1] for part in parts)
    return through, kept, wrong


def the_day(name, how, found, path):
    if name == "Baltimore":
        old = next((m for m in (re.search(rf"Data for week ending {DAY}", line) for line in found) if m), None)
        if old:
            return a_day(old[1])
        rows = [re.findall(r"\d+/\d+/\d{4}", line) for line in found]
        ends = [row for row in rows if len(row) == 6]
        return a_day(ends[1][4]) if len(ends) > 1 else None
    if name == "Detroit":           # printed on Monday, with what happened until Sunday
        match = next((m for m in (re.search(r"Monday, ([A-Z][a-z]+ \d+, ?\d{4})", line) for line in found) if m), None)
        return date.fromordinal(a_day(match[1]).toordinal() - 1) if match else None
    if name == "Houston":
        match = next((m for m in (re.search(r"Summary: ?([A-Z][a-z]+) (\d{4})", line) for line in found) if m), None)
        return month_end(int(match[2]), MONTHS[match[1].lower()]) if match else None
    if name == "Los Angeles County":        # JANUARY 1 - NOVEMBER 30, 2025 vs. 2026
        match = next((m for m in (re.search(r"JANUARY 1 - ([A-Z]+ \d+), ?\d{4} vs\.? (\d{4})", line) for line in found) if m), None)
        return a_day(f"{match[1].title()}, {match[2]}") if match else None
    if name == "San Francisco":
        match = next((m for m in (re.search(r"([A-Z][a-z]+) 1 ?- ?(\d+), ?(\d{4})", line) for line in found) if m), None)
        if match and match[1].lower() in MONTHS:
            return a_day(f"{match[1]} {match[2]}, {match[3]}")
    if how["every"] == "month" and "day" not in how and re.match(r"\d{4}-\d\d", path.stem):
        return month_end(*map(int, path.stem.split("-")[:2]))
    for line in found:
        match = re.search(how["day"], line)
        if match:
            return a_day(match.groups()[-1].title())


def month_end(year, month):
    return date(year, month, calendar.monthrange(year, month)[1])


def boston(path):
    """Two pages, by district. The header says which year goes first."""
    first, second = lines(path, 0), lines(path, 1)
    days = next((re.findall(r"\d+/\d+/\d{4}", line) for line in first if len(re.findall(r"\d+/\d+/\d{4}", line)) == 4), None)
    if not days:
        return None, {}, []
    ends = sorted((a_day(days[1]), a_day(days[3])))
    kept, wrong = {}, []
    for some, names in ((first, ("murder", "rape", "robbery", "domestic", "other")), (second, ("shops", "homes", "from cars", "other larceny", "car theft"))):
        years = next((re.findall(r"20\d\d", line) for line in some if re.match(r"Area", line)), None)
        place = next((i for i, line in enumerate(some) if line.startswith("Grand")), None)
        row = place is not None and (numbers(some[place][5:]) or numbers(some[place - 1]))      # sometimes the numbers sit a little higher than the label
        if not years or not row or len(row) < 15:
            continue
        now = years.index(str(ends[1].year))
        counts = {name: (int(row[3 * i + now]), int(row[3 * i + 1 - now])) for i, name in enumerate(names)}
        if "rape" in counts:
            kept.update({name: counts[name] for name in ("murder", "rape", "robbery")})
            kept["aggravated assault"] = tuple(a + b for a, b in zip(counts["domestic"], counts["other"]))
        else:
            kept["car theft"], kept["burglary"] = counts["car theft"], tuple(a + b for a, b in zip(counts["shops"], counts["homes"]))
            if len(row) > 17:           # the last column is every crime of the two pages
                total = int(row[15 + now]), int(row[16 - now])
                if agrees(*total, row[17]):
                    kept["total"] = total
                else:
                    wrong.append(("total", total, row[17]))
    return ends[1], kept, wrong


def dallas(path):
    """The rows with family violence go apart from the rest, and each group ends in a total."""
    kept, wrong, through = {}, [], None
    groups = {"aggravated assault": r"Agg Assault N?FV", "murder": r"Murder/Non-Negligent Manslaughter( N?FV)?", "robbery": r"Robbery [A-Za-z ]+?", "rape": r"(City Total \w+ )?Rape N?FV"}
    parts = {crime: [] for crime in groups}
    for page in (0, 1):
        for line in lines(path, page):
            match = re.search(r"as of \w+, ([A-Z][a-z]+ \d+, ?\d{4})", line)
            if match and not through:
                through = a_day(match[1])
            total = re.match(r"City Total(?= [\d-])", line)
            crime = "total" if total else next((crime for crime, label in groups.items() if re.match(label + r"(?=\s+-?\d)", line)), None)
            if not crime:
                continue
            row = numbers(re.sub(r"^\D+", "", line) if total else re.sub(r"^.*?(?=\s-?\d)", "", line))
            if len(row) < 11:
                continue
            this, last, change = int(row[7]), int(row[8]), row[10]
            if not agrees(this, last, change) and max(this, last) > 0:
                wrong.append((crime, line))
            elif crime == "total":
                kept.setdefault("total", (this, last))
            else:
                parts[crime].append((this, last))
    for crime, some in parts.items():
        if len(some) >= 2 and not any(bad[0] == crime for bad in wrong):
            kept[crime] = sum(part[0] for part in some), sum(part[1] for part in some)
    return through, kept, wrong


def chicago(path):
    """The first table of the first page: seven days, 28 days and the year so far."""
    import pdfplumber
    with pdfplumber.open(path) as pdf:
        words = pdf.pages[0].extract_words(x_tolerance=1.5)
    match = re.search(r"Week of\s+\d+-\w+-\d+\s+Through\s+(\d+)-(\w+)-(\d+)", " ".join(word["text"] for word in words))
    kept, wrong = {}, []
    for crime, label in {"murder": "MURDER", "rape": "SEXUAL", "robbery": "ROBBERY", "burglary": "BURGLARY", "car theft": "MOTOR", "total": "TOTAL"}.items():
        first = next((word for word in words if word["text"] == label), None)
        if not first:
            continue
        middle = (first["top"] + first["bottom"]) / 2
        row = [text for _, text in sorted((w["x0"], w["text"].replace(",", "")) for w in words if abs((w["top"] + w["bottom"]) / 2 - middle) < 5 and re.fullmatch(r"-?[\d,]+%?", w["text"]))][:9]
        if len(row) == 9 and all(row[i].endswith("%") for i in (2, 5, 8)):
            if not agrees(int(row[6]), int(row[7]), row[8]):
                wrong.append((crime, row))
            else:
                kept[crime] = int(row[6]), int(row[7])
    if not match:
        return None, {}, []
    month = next(i for i, name in enumerate(calendar.month_abbr) if name and match[2].lower().startswith(name.lower()))
    return date(2000 + int(match[3]) % 100, month, int(match[1])), kept, wrong


def oakland(path):
    """One page of a longer document, with spaces between its digits: what counts is how far apart they are printed."""
    import pdfplumber
    with pdfplumber.open(path) as pdf:
        for page in pdf.pages:
            text = page.extract_text() or ""
            if "Weekly Crime Report" in text and "Citywide" in text:
                break
        else:
            return None, {}, []
        letters, found = sorted((c for c in page.chars if c["text"].strip()), key=lambda c: (c["top"] + c["bottom"], c["x0"])), []
    for c in letters:
        middle = (c["top"] + c["bottom"]) / 2
        if not found or abs(found[-1][0] - middle) > 2.5:
            found.append((middle, []))
        found[-1][1].append((c["x0"], c["x1"], c["text"]))
    for i, (_, line) in enumerate(found):
        line.sort()
        found[i] = line[0][2] + "".join((" " if b[0] - a[1] > 8 else "") + b[2] for a, b in zip(line, line[1:]))
    day, month, year = next(m.groups() for m in (re.search(r"[–-](\d{1,2})([A-Z][a-z]{2})[a-z]*\.?,(\d{4})", line) for line in found) if m)
    kept, wrong = {}, []
    for crime, label in DEPARTMENTS["Oakland"]["rows"].items():
        part = take(found, (3, 2, 4), label)
        if part and agrees(*part):
            kept[crime] = part[:2]
        elif part:
            wrong.append((crime, [part]))
    return date(int(year), next(i for name, i in MONTHS.items() if name.startswith(month.lower())), int(day)), kept, wrong


SPECIAL = {"Boston": boston, "Dallas": dallas, "Chicago": chicago, "Oakland": oakland}


def one(task):
    name, path = task
    try:
        return name, path, *read(name, path)
    except Exception as error:       # a file that is not what its name says
        return name, path, None, {}, [("error", repr(error)[:120])]


def read_all(folder):
    folders = {re.sub(r"[^a-z]", "", name.lower()): name for name in DEPARTMENTS}
    tasks = [(folders[place.name], path) for place in sorted(pathlib.Path(folder).iterdir()) if place.name in folders for path in sorted(place.iterdir()) if path.suffix in (".pdf", ".html")]
    with ProcessPoolExecutor(4) as pool:
        return list(pool.map(one, tasks, chunksize=4))


# --- What is kept: data/printed.csv (the counts) and data/printed_reports.csv (where each report is, and the day that it was read) ---

ROWS, REPORTS = pathlib.Path("data/printed.csv"), pathlib.Path("data/printed_reports.csv")


def load():
    rows, reports = {}, {}
    if ROWS.exists():
        with open(ROWS, encoding="utf-8") as file:
            rows = {(row["department"], date.fromisoformat(row["through"]), row["crime"]): (int(row["this_year"]), int(row["last_year"])) for row in csv.DictReader(file)}
        with open(REPORTS, encoding="utf-8") as file:
            reports = {(row["department"], date.fromisoformat(row["through"])): (row["report"], row["read"]) for row in csv.DictReader(file)}
    return rows, reports


def add(read, rows, reports):
    """Adds what was read. When two copies say they go through the same day, the first one stays."""
    new = 0
    for name, address, through, kept, _ in read:
        if through and kept and (name, through) not in reports:
            reports[name, through] = address, str(date.today())
            rows.update({(name, through, crime): counts for crime, counts in kept.items()})
            new += 1
    return new


def save(rows, reports):
    for path, head, table in ((ROWS, "department,through,crime,this_year,last_year", [[*key, *rows[key]] for key in sorted(rows)]), (REPORTS, "department,through,report,read", [[*key, *reports[key]] for key in sorted(reports)])):
        with open(path, "w", newline="", encoding="utf-8") as file:
            write = csv.writer(file, lineterminator="\n")
            write.writerow(head.split(","))
            write.writerows(table)


# --- The newest report of each department ---

SLOW, asked = {"ppd.providenceri.gov": 30}, {}         # seconds between two requests, where the site asks for it


def get(address):
    host = urllib.parse.urlsplit(address).netloc
    time.sleep(max(0, asked.get(host, -60) + SLOW.get(host, 0) - time.monotonic()))
    asked[host] = time.monotonic()
    return urllib.request.urlopen(urllib.request.Request(address.replace(" ", "%20"), headers={"User-Agent": "reading-notes/1.0"}), timeout=60).read()


def links(address, pattern):
    text = html.unescape(html.unescape(get(address).decode("utf-8", "replace"))).replace("\\/", "/")
    return [urllib.parse.urljoin(address, link) for link in re.findall(pattern, text)]


def san_francisco():
    page = "https://www.sanfranciscopolice.org/stay-safe/crime-data/crime-reports"
    found = re.findall(r'href="([^"]+\.pdf)"[^>]*>[^<]*?Report,? ([A-Z][a-z]+) (20\d\d)', html.unescape(get(page).decode("utf-8", "replace")))
    return [urllib.parse.urljoin(page, max(found, key=lambda link: (int(link[2]), MONTHS.get(link[1].lower(), 0)))[0])]


def richmond():
    table = html.unescape(get("https://www.rva.gov/police/weekly-city-crime-stats").decode("utf-8", "replace"))
    for row in re.findall(r"(?is)<tr[^>]*>(.*?)</tr>", table):
        cells = re.findall(r"(?is)<t[dh][^>]*>(.*?)</t[dh]>", row)
        found = re.findall(r'href="(/media/\d+)"[^>]*>(?:\s|<[^>]+>)*YTD', cells[-1]) if len(cells) >= 5 else []
        if found:                    # the last column is the whole city
            return links("https://www.rva.gov" + found[0], r'href="([^"]+\.pdf)"')[:1]


def detroit():
    monday = date.today() - timedelta(date.today().weekday())
    for day in (monday, monday - timedelta(7), monday - timedelta(14)):
        for month in {day.strftime("%Y-%m"), (day + timedelta(7)).strftime("%Y-%m")}:
            yield f"https://detroitmi.gov/sites/detroitmi.localhost/files/events/{month}/{day:%y%m%d}%20DPD%20Weekly%20Stats.pdf"


SEARCH = "https://www.arcgis.com/sharing/rest/search?f=json&num=1&sortField=created&sortOrder=desc&q=" + urllib.parse.quote('owner:baltimore_city AND title:"Incident Report" AND type:PDF')
NEWEST = {
    "New York": lambda: ["https://www.nyc.gov/assets/nypd/downloads/pdf/crime_statistics/cs-en-us-city.pdf"],
    "Los Angeles": lambda: ["https://lapdonlinestrgeacc.blob.core.usgovcloudapi.net/lapdonlinemedia/cityprof.pdf"],
    "San Francisco": san_francisco,
    "Washington": lambda: ["https://mpdc.dc.gov/dailycrime"],
    "Baltimore": lambda: [f"https://www.arcgis.com/sharing/rest/content/items/{item['id']}/data" for item in json.loads(get(SEARCH))["results"]],
    "Providence": lambda: [item["source_url"] for item in json.loads(get("https://ppd.providenceri.gov/wp-json/wp/v2/media?search=D_ALL&per_page=1&_fields=source_url"))],
    "Richmond": richmond,
    "Virginia Beach": lambda: links("https://police.virginiabeach.gov/your-vbpd/department-data", r"https://[^\"'<>\\ ]+WAVES[^\"'<>\\ ]*?\.pdf")[:1],
    "Detroit": detroit,
    "Houston": lambda: ["https://www.houstontx.gov/police/department_reports/operational_summary/NIBRS_MonthlyOperationalSummary.pdf"],
    "Los Angeles County": lambda: ["http://shq.lasdnews.net/CrimeStats/CAASS/Department-CurrentMonth-YTD.PDF"],
    "Boston": lambda: [link for post in json.loads(get("https://police.boston.gov/wp-json/wp/v2/posts?categories=21&per_page=1&_fields=content")) for link in re.findall(r'href="([^"]+\.pdf)"', post["content"]["rendered"])[:1]],
    "Dallas": lambda: ["https://dallaspolice.net/resources/CrimeReports/NIBRS%20REPORT%20Compstat%20Daily%20V1.pdf"],
}


BY_NAME = {"Detroit"}    # refuses the servers where the weekly reading runs, so it is only read when asked for by its name


def fetch(names=()):
    """One or two requests for each department. One that does not answer stays as it was."""
    with tempfile.TemporaryDirectory() as folder:
        for name, addresses in NEWEST.items():
            if name not in names if names else name in BY_NAME:
                continue
            try:
                for address in addresses() or []:
                    try:
                        body = get(address)
                    except urllib.error.HTTPError as error:
                        if error.code == 404:
                            continue
                        raise
                    path = pathlib.Path(folder) / (re.sub(r"\W", "", name) + (".pdf" if b"%PDF" in body[:200] else ".html"))
                    path.write_bytes(body)
                    through, kept, wrong = read(name, path)
                    print(f"{name}: through {through}, {len(kept)} rows", wrong or "")
                    yield name, address, through, kept, wrong
                    break
                else:
                    print(f"{name}: no report was found")
            except Exception as error:
                print(f"{name}: did not answer ({str(error)[:90]})")


# --- Each report beside the one of a year earlier ---

FEW = 50
NOT_MONTHLY = 35         # days between two reports: with more, what was printed in between is not known
NEAR = 3                 # days from the only report that there is: its count is adjusted in proportion
# A department that changes how it counts cannot be compared with what it had printed before. When a report has older years too, they show it:
# from December 2025 to December 2026 Chicago raised its rapes of 2022, 2023 and 2024 by 8 to 10%, and cases of so long ago hardly come in late.
CHANGED = {("Baltimore", None): [date(2025, 1, 1)], ("Baltimore", "rape"): [date(2024, 7, 14)]}
CHANGED.update({("Los Angeles", crime): [date(2026, 1, 1)] for crime in ("murder", "burglary", "larceny", "car theft", "violent", "property", "total")})
CHANGED.update({("Chicago", crime): [date(2026, 1, 1)] for crime in ("rape", "total")})


def year_before(day):
    return day.replace(year=day.year - 1, day=28 if (day.month, day.day) == (2, 29) else day.day)


def printed_then(counts, day):
    """What the reports of a year earlier said for the same dates: the one of that day, the point between the two around it, or the only one that is near."""
    day = year_before(day)
    if day in counts:
        return counts[day], [day]
    before, after = [d for d in counts if d < day and d.year == day.year], [d for d in counts if d > day and d.year == day.year]
    a, b = max(before, default=None), min(after, default=None)
    if a and b and (b - a).days <= NOT_MONTHLY:
        return counts[a] + (counts[b] - counts[a]) * (day - a).days / (b - a).days, [a, b]
    near = min((d for d in (a, b) if d), key=lambda d: abs((d - day).days), default=None)
    if near and abs((near - day).days) <= NEAR:
        return counts[near] * day.timetuple().tm_yday / near.timetuple().tm_yday, [near]


def shown(days, today):
    """The newest day and, in the first half of a year, also the last one of the year before: a new year has few cases, and people still write about the one that ended."""
    ended = {day for day in days if day.year == today.year - 1 and today.month <= 6}
    return sorted({max(days), max(ended, default=max(days))}, reverse=True)


def in_order(some):
    """The count of a year so far only grows. This is the longest run of reports in which it does: the rest are typing errors of the report, or another table."""
    some, best = sorted(some), []
    for this, last in ((this, last) for _, this, last in some):
        before = [best[i] for i in range(len(best)) if this >= 0.9 * some[i][1] - 3 and last >= 0.9 * some[i][2] - 3]
        best.append(max(before, key=len, default=[]) + [len(best)])
    return [some[i] for i in max(best, key=len)]


def steady(some):
    """Late cases come in little by little. If the count of last year jumps from one report to the next and the old reports do not, what is
    counted changed, or the table of that day was wrong. For each department, crime and year this is the longest run without a jump."""
    def follows(a, b):
        now, then = b["last_year"] - a["last_year"], b["last_year_then"] - a["last_year_then"]
        return abs(now - then) <= max(0.015 * b["last_year_then"], 6 * math.sqrt(abs(now) + abs(then)))
    series, kept = defaultdict(list), []
    for pair in some:
        series[pair["department"], pair["crime"], pair["through"].year].append(pair)
    for run in series.values():
        best = []
        for k, pair in enumerate(run):
            best.append(max((best[i] for i in range(k) if follows(run[i], pair)), key=len, default=[]) + [k])
        kept += [run[k] for k in max(best, key=len)]
    return sorted(kept, key=lambda pair: (pair["department"], pair["through"], pair["crime"]))


def enough(pair):
    """Whether there are cases to say how the change of a year ago ended: what was published then, and what it is with the count that last year has now."""
    return min(pair["last_year"], pair["last_year_then"], pair["before_that"]) >= FEW


def growth(pair):
    """How much the count of last year had grown when it was counted again."""
    return pair["last_year"] / pair["last_year_then"] - 1


def before(run, day):
    """In one department and one crime, the comparison of a year before that day, or the nearest one."""
    day = year_before(day)
    near = [pair for pair in run if pair["through"].year == day.year and abs((pair["through"] - day).days) <= NOT_MONTHLY and min(pair["last_year"], pair["last_year_then"]) >= FEW]
    return min(near, key=lambda pair: abs((pair["through"] - day).days), default=None)


def habit(some, name, day, crime="rape"):
    """How much the count of the year before last had grown in its own first year, if it is known. When it grew too, this is no one-time change."""
    pair = before([pair for pair in some if (pair["department"], pair["crime"]) == (name, crime)], day)
    return {"habit": round(growth(pair), 4)} if pair else {}


def pairs(rows):
    """Each report beside the one of a year earlier, if the two count the same thing."""
    return steady(beside(rows))


def beside(rows):
    series = defaultdict(list)
    for (name, through, crime), (this, last) in rows.items():
        series[name, crime, through.year].append((through, this, last))
    good = {(name, through, crime): (this, last) for (name, crime, _), some in series.items() for through, this, last in in_order(some)}
    counts, lasts = defaultdict(dict), defaultdict(dict)
    for (name, through, crime), (this, last) in good.items():
        counts[name, crime][through], lasts[name, crime][through] = this, last
    for (name, through, crime), (this, last) in sorted(good.items()):
        then = printed_then(counts[name, crime], through)
        changes = CHANGED.get((name, crime), []) + CHANGED.get((name, None), [])
        if then and then[0] and last and not any(then[1][0] < day <= through for day in changes):
            yield dict(department=name, crime=crime, through=through, this_year=this, last_year=last, last_year_then=round(then[0], 1), read_from=then[1],
                       before_that=round(printed_then(lasts[name, crime], through)[0], 1),             # the year before last, in the same old reports: a year ago, that was the count to compare with
                       printed=this / last - 1, same_age=this / then[0] - 1, grew=last / then[0] - 1)


def by_year(some, crime):
    """One comparison for each department and year: the last one, if there were enough cases. Not of one that prints last year as it stood then."""
    last = {}
    for pair in some:
        if pair["crime"] == crime and not DEPARTMENTS[pair["department"]].get("keeps") and min(pair["last_year"], pair["last_year_then"]) >= FEW and pair["through"].month > 2:
            last[pair["department"], pair["through"].year] = pair
    return list(last.values())


def summary(some, crime):
    years = by_year(some, crime)
    mean = lambda field: statistics.mean(pair[field] for pair in years)
    return dict(departments=len({pair["department"] for pair in years}), years=len(years), up=sum(pair["grew"] > 0 for pair in years), grew=mean("grew"), printed=mean("printed"),
                same_age=mean("same_age"), wrong_way=sum(pair["printed"] < 0 <= pair["same_age"] for pair in years))


def report(rows, reports):
    some, before = pairs(rows), {(pair["department"], pair["through"], pair["crime"]) for pair in beside(rows)}
    with open("results/printed.csv", "w", newline="", encoding="utf-8") as file:
        write = csv.writer(file, lineterminator="\n")
        write.writerow("department,crime,through,this_year,last_year,last_year_as_printed_then,from_the_reports_of,printed_change,same_age_change,last_year_grew".split(","))
        for pair in some:
            write.writerow([pair["department"], pair["crime"], pair["through"], pair["this_year"], pair["last_year"], pair["last_year_then"], " and ".join(map(str, pair["read_from"])),
                            *(f"{pair[field]:.4f}" for field in ("printed", "same_age", "grew"))])
    places, compared, newest = [], defaultdict(set), max(through for _, through in reports)
    for pair in some:
        compared[pair["department"]].add(pair["through"])
    for name, how in DEPARTMENTS.items():
        days = shown(compared[name], newest) if name in compared else sorted(through for place, through in reports if place == name)[-1:]      # those that have another one to stand beside or, if there is none, the last one
        for through in days:
            crimes, ago = {crime: [*rows[name, through, crime]] for crime in CRIMES if (name, through, crime) in rows}, {}
            for pair in some:
                if pair["department"] == name and pair["through"] == through:
                    crimes[pair["crime"]] += [pair["last_year_then"], *(str(day) for day in pair["read_from"])]
                    if enough(pair):
                        ago[pair["crime"]] = pair["before_that"]
            places.append(dict(name=name, state=how["state"], every=how["every"], who=how.get("who", f"the {name} police"), calls=how.get("calls", {}), why=how.get("why"), keeps=how.get("keeps", False), **({"tells": TELLS[name][through.year]} if through.year in TELLS.get(name, {}) else {}),
                               jumped=[crime for crime, counts in crimes.items() if len(counts) == 2 and (name, through, crime) in before],
                               through=str(through), report=reports[name, through][0], crimes=crimes, ago=ago, **(habit(some, name, through) if "rape" in ago else {}),
                               before=[[day, reports[name, date.fromisoformat(day)][0], {crime: rows[name, date.fromisoformat(day), crime][0] for crime, counts in crimes.items() if day in counts[3:]}]
                                       for day in sorted({day for counts in crimes.values() for day in counts[3:]})]))      # the reports of a year earlier, and what they had counted
    grew = {crime: [[pair["department"], pair["through"].year, *(round(pair[field], 4) for field in ("grew", "printed", "same_age"))] for pair in by_year(some, crime)] for crime in CRIMES}
    pathlib.Path("docs/printed.json").write_text(json.dumps(dict(reports=len(reports), places=places, grew=grew, summary={crime: summary(some, crime) for crime in CRIMES if grew[crime]}), separators=(",", ":")) + "\n", encoding="utf-8")
    return some


CRIMES = ("rape", "robbery", "aggravated assault", "murder", "burglary", "larceny", "car theft", "violent", "property", "total")

if __name__ == "__main__":
    rows, reports = load()
    if sys.argv[1:2] == ["fetch"]:
        print(add(list(fetch(sys.argv[2:])), rows, reports), "new reports")
        save(rows, reports)
    elif sys.argv[1:2] == ["read"]:
        read_now = read_all(sys.argv[2])
        for name, path, through, kept, wrong in read_now:
            if wrong or not kept or not through:
                print(name, path.name, through, len(kept), "rows; not kept:", str(wrong)[:200], file=sys.stderr)
        where = {}
        for place in pathlib.Path(sys.argv[2]).glob("*/sources.tsv"):
            where.update({(place.parent.name, file): address for file, address in (line.split("\t") for line in place.read_text(encoding="utf-8").splitlines())})
        print(add([(name, where.get((path.parent.name, path.name), path.name), *rest) for name, path, *rest in read_now], rows, reports), "new reports")
        save(rows, reports)
    some = report(rows, reports)
    print(len(reports), "reports,", len(rows), "counts,", len(some), "with a report of a year earlier")
    for crime in CRIMES:
        if by_year(some, crime):
            print(f"{crime:20}", {field: round(value, 3) if isinstance(value, float) else value for field, value in summary(some, crime).items()})
