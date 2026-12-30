"""How often the change from last year's first count was the better one.

    python -m study.record        each old number that has had a year to settle: results/record.csv and docs/record.json

For each old number there are three changes: the one that was published, the one from the first count of the year before, and
the one that there was a year later, with twelve more months of late cases in both years. The better of the first two is the one
that came closer to the last.
"""
import csv
import json
import pathlib
import statistics
from collections import defaultdict

from study import crime_index, printed, survey
from study.printed import FEW, before, by_year, growth, year_before

APART = 0.01             # with less than a point between the two changes, either one will do


def runs_of(some):
    runs = defaultdict(list)
    for pair in some:
        runs[pair["department"], pair["crime"]].append(pair)
    return runs


def settled(good):
    """The comparisons of the survey or of the index that have another one exactly a year later."""
    runs, later = runs_of(good), {(pair["department"], pair["crime"], year_before(pair["through"])): pair for pair in good}
    for (name, crime), run in runs.items():
        for pair in run:
            then, old = later.get((name, crime, pair["through"])), before(run, pair["through"])
            if then and min(pair["last_year"], pair["last_year_then"], then["last_year"]) >= FEW:
                yield dict(department=name, crime=crime, through=pair["through"], published=pair["this_year"] / pair["last_year"] - 1, first=pair["this_year"] / pair["last_year_then"] - 1,
                           later=then["last_year"] / pair["last_year"] - 1, grew=growth(pair), earlier=growth(old) if old else None)


def settled_reports(some):
    """The same with the reports of the departments, once a year for each one. They are not of the same day every year, so how much a count had grown is the one of the nearest day."""
    runs = runs_of(some)
    for crime in printed.CRIMES:
        for then in by_year(some, crime):
            run, last = runs[then["department"], crime], then["before_that"]
            pair = before(run, then["through"])
            if pair and min(last, then["last_year_then"], then["last_year"]) >= FEW:
                old = before(run, pair["through"])
                yield dict(department=then["department"], crime=crime, through=year_before(then["through"]), published=then["last_year_then"] / last - 1, first=then["last_year_then"] / last * (1 + growth(pair)) - 1,
                           later=then["last_year"] / last - 1, grew=growth(pair), earlier=growth(old) if old else None)


def better(rows):
    """The times that the change from the first count was the better one, and of how many."""
    return [sum(abs(row["first"] - row["later"]) < abs(row["published"] - row["later"]) for row in rows), len(rows)]


def score(rows):
    """How far each change was from the one of a year later, in points: on average, with its sign, and in the middle one. And which was better when they were a point or more apart:
    when last year's count had grown, when the one of the year before had grown too (`again`) or had not (`once`), and when it had gone down."""
    points = lambda x: round(100 * x, 2)
    apart = [row for row in rows if abs(row["published"] - row["first"]) >= APART]
    grew = [row for row in apart if row["grew"] > 0]
    known = [row for row in grew if row["earlier"] is not None]
    return dict(all=len(rows), departments=len({row["department"] for row in rows}), low=[points(statistics.mean(row[field] - row["later"] for row in rows)) for field in ("published", "first")],
                middle=[points(statistics.median(abs(row[field] - row["later"]) for row in rows)) for field in ("published", "first")], grew=better(grew), again=better([row for row in known if row["earlier"] >= APART]),
                once=better([row for row in known if row["earlier"] < APART]), fell=better([row for row in apart if row["grew"] <= 0]))


def settle(reports, surveys, releases):
    """The old numbers of the reports of the departments, of the national survey and of the Crime Index, from their counts."""
    return dict(own=list(settled_reports(printed.pairs(reports))), survey=list(settled(survey.compared(list(survey.pairs(surveys)))[0])), index=list(settled(crime_index.compared(list(crime_index.pairs(releases)))[0])))


def sources():
    """All of them, with the name of each department."""
    releases, _, departments, _ = crime_index.load()
    named = {code: f"{name}, {state}" if name else code for code, (name, state, _) in departments.items()}
    return {source: [dict(row, department=named.get(row["department"], row["department"])) for row in some] for source, some in settle(printed.load()[0], survey.load()[0], releases).items()}


def report(rows):
    with open("results/record.csv", "w", newline="", encoding="utf-8") as file:
        write = csv.writer(file, lineterminator="\n")
        write.writerow("source,department,crime,through,published_change,change_from_the_first_count,change_a_year_later,last_year_grew,the_year_before_grew".split(","))
        for source, some in rows.items():
            for row in sorted(some, key=lambda row: (row["crime"], row["department"], row["through"])):
                write.writerow([source, row["department"], row["crime"], row["through"], *("" if row[field] is None else f"{row[field]:.4f}" for field in ("published", "first", "later", "grew", "earlier"))])
    record = {source: {crime: score([row for row in some if row["crime"] == crime]) for crime in printed.CRIMES if any(row["crime"] == crime for row in some)} for source, some in rows.items()}
    pathlib.Path("docs/record.json").write_text(json.dumps(record, separators=(",", ":")) + "\n", encoding="utf-8")
    return record


if __name__ == "__main__":
    for source, crimes in report(sources()).items():
        print(source)
        for crime, s in crimes.items():
            print(f"  {crime:18} {s['all']:4} of {s['departments']:3} departments | too low by {-s['low'][0]:5.2f} as published and {-s['low'][1]:5.2f} from the first count | in the middle {s['middle'][0]:.2f} and {s['middle'][1]:.2f} away"
                  f" | better from the first count: grew {s['grew']}, the year before too {s['again']}, the year before not {s['once']}, went down {s['fell']}")
