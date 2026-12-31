"""The method against a made-up city, and the numbers that are written in words against the results."""
import calendar
import csv
import json
import math
import pathlib
import re
import urllib.error
from datetime import date

import pytest

from study import crime_index, fbi, fbi_departments, fbi_everyone, printed, record, survey
from study.download import half_month
from study.method import change, compare, half_months, load, on_record
from study.weekly import describe, lines

ROOT = pathlib.Path(__file__).resolve().parent.parent
README = (ROOT / "README.md").read_text(encoding="utf8")
PAGE = (ROOT / "docs" / "index.html").read_text(encoding="utf8")
SUMMARY = json.loads((ROOT / "results" / "summary.json").read_text(encoding="utf8"))


def table(path):
    with open(ROOT / path, encoding="utf8") as file:
        return list(csv.DictReader(file))


def slow_city(per_year=1000):
    """The same cases every year. Half are reported that June, and the other half the June after."""
    return {(year, day): per_year // 2 for year in range(2018, 2024) for day in (date(year, 6, 15), date(year + 1, 6, 15))}


def test_nothing_changed_and_the_usual_comparison_says_it_fell_by_half():
    c = compare(slow_city(), 2022, date(2023, 1, 15))
    assert (c["read"], c["same_age"], c["now"]) == (-0.5, 0, 0)
    assert (c["year"], c["before"], c["before_then"]) == (500, 1000, 500)


def test_a_real_change_is_seen_at_the_same_age():
    cases = slow_city()
    for day in (date(2022, 6, 15), date(2023, 6, 15)):
        cases[2022, day] = 600
    c = compare(cases, 2022, date(2023, 1, 15))
    assert round(c["read"], 6) == -0.4 and round(c["same_age"], 6) == round(c["now"], 6) == 0.2


def test_the_day_of_the_reading_is_not_counted():
    cases = {(2022, date(2022, 12, 15)): 3, (2022, date(2023, 1, 1)): 4, (2022, date(2023, 1, 15)): 5}
    assert on_record(cases, 2022, date(2023, 1, 1)) == 3 and on_record(cases, 2022, date(2023, 1, 15)) == 7


def test_half_months():
    assert [half_month(day) for day in ("2024-02-01T00:00:00", "2024-02-14T23:00:00", "2024-02-15T00:00:00", "2024-02-29T10:00:00")] == ["2024-02-01", "2024-02-01", "2024-02-15", "2024-02-15"]
    assert [str(day) for day in half_months(date(2023, 12, 1), date(2024, 1, 20))] == ["2023-12-01", "2023-12-15", "2024-01-01", "2024-01-15"]
    assert change(1, 0) != change(1, 0)


def test_every_city_has_cases_in_all_its_years():
    counts = load(ROOT / "data" / "cities.csv")
    for row in table("results/comparisons.csv"):
        cases, year = counts[row["city"], row["crime"]], int(row["year"])
        assert on_record(cases, year, date(2100, 1, 1)) == int(row["year_now"]) > 0


def test_the_table_of_the_seven_cities_in_the_readme():
    for crime, name in (("rape", "Rape"), ("fraud", "Fraud"), ("robbery", "Robbery")):
        s = SUMMARY[crime]
        assert f"| {name} | {s['comparisons']} | {s['too_low']} | {abs(s['mean_miss']):.1f} | {s['wrong_way']} |" in README
    rape = SUMMARY["rape"]
    assert f"{rape['fair_size']:.1f} points off instead of {abs(rape['mean_miss']):.1f}" in README.replace("\n", " ")
    assert f"{rape['fair_wrong_way']} times in {rape['fair_comparisons']} instead of {rape['wrong_way']} in {rape['comparisons']}" in README.replace("\n", " ")


def test_waiting_does_not_fix_it():
    row = next(r for r in table("results/settling.csv") if r["crime"] == "rape" and float(r["months"]) == 12)
    for text in (README.replace("\n", " "), PAGE):
        assert f"still {abs(float(row['mean_miss'])):.1f} points too low on average, and only {row['within_one_point']} of {row['comparisons']} were within one point" in text


def test_the_weekly_report_in_words(monkeypatch):
    monkeypatch.chdir(ROOT)
    rows = list(lines())
    of = lambda crime, window: describe([r for r in rows if r["crime"] == crime and r["window"] == window])
    robbery, assault, year = of("robbery", "week"), of("sexual assault", "week"), of("sexual assault", "year")
    assert f"| Robbery | {robbery['printed_total']:.0f}% | {robbery['now_total']:.0f}% |" in README
    assert f"| Sexual assault | {assault['printed_total']:.0f}% | {assault['now_total']:.0f}% |" in README
    assert (assault["reports"], assault["printed"]["fall"], assault["now"]) == (65, 62, {"fall": 30, "rise": 30, "same": 5})
    assert (year["printed"]["fall"], year["now"]["rise"]) == (57, 46)
    for text in (README.replace("\n", " "), PAGE):
        assert re.search(r"in 62 of the 65 weeks", text) and "30 falls, 30 rises and 5 ties" in text


def test_the_headline_of_the_page():
    row = next(r for r in table("results/comparisons.csv") if (r["city"], r["crime"], r["year"]) == ("New York", "rape", "2017"))
    assert (f"{100 * float(row['read']):.1f}", f"{100 * float(row['now']):.1f}") == ("-7.2", "2.4")
    late = next(r for r in table("results/comparisons.csv") if (r["city"], r["crime"], r["year"]) == ("New York", "rape", "2022"))
    assert f"{100 * float(late['same_age']):.1f}% for 2022, and the data now say {100 * float(late['now']):.1f}%" in README.replace("\n", " ")
    assert f"{100 * float(late['same_age']):.1f}% for 2022, and the data now say {100 * float(late['now']):.1f}%" in PAGE


def test_the_page_draws_the_same_counts():
    data = json.loads((ROOT / "docs" / "data.json").read_text(encoding="utf8"))
    counts = load(ROOT / "data" / "cities.csv")
    for city, c in data["cities"].items():
        for crime, years in c["crimes"].items():
            for year, series in years.items():
                assert sum(series) == on_record(counts[city, crime], int(year), date(2100, 1, 1))


# --- The printed reports ---

def test_a_row_is_kept_only_if_the_printed_change_agrees_with_its_two_counts():
    assert printed.agrees(1231, 1261, "-2.4%") and printed.agrees(109, 100, "9%")
    assert printed.agrees(90, 100, "10.0")           # an arrow instead of the sign
    assert not printed.agrees(1231, 1261, "-4.2%") and not printed.agrees(110, 100, "-10%") and not printed.agrees(5, 0, "N/C")
    assert printed.a_day("12/5/26") == printed.a_day("12/05/2026") == printed.a_day("December 5, 2026") == date(2026, 12, 5)


def test_what_was_printed_a_year_before():
    counts = {date(2025, 11, 29): 1100, date(2025, 12, 13): 1170, date(2025, 2, 28): 200}
    assert printed.printed_then(counts, date(2026, 12, 13)) == (1170, [date(2025, 12, 13)])
    assert printed.printed_then(counts, date(2026, 12, 6)) == (1135, [date(2025, 11, 29), date(2025, 12, 13)])
    assert printed.printed_then(counts, date(2026, 7, 1)) is None and printed.printed_then(counts, date(2026, 12, 20)) is None      # too far apart, and after the last one
    assert printed.printed_then({date(2023, 2, 28): 9}, date(2024, 2, 29)) == (9, [date(2023, 2, 28)])
    assert printed.printed_then({date(2025, 8, 24): 236}, date(2026, 8, 23)) == (235, [date(2025, 8, 24)])      # one day more


def test_what_a_change_of_a_year_ago_was_compared_with():
    # The report of a year ago had 233 rapes beside 294. It is of three days more, so both are taken back by the same three days, and the change is still the one that was printed.
    rows = {("Detroit", date(2025, 12, 31), "rape"): (233, 294), ("Detroit", date(2026, 12, 28), "rape"): (232, 266)}
    pair, = printed.pairs(rows)
    assert (pair["last_year_then"], pair["before_that"]) == (231.1, 291.6) and abs(231.1 / 291.6 - 233 / 294) < 0.0005
    assert printed.enough(pair) and not printed.enough({**pair, "before_that": 49})
    # Between two reports, both are the point between them.
    rows = {("Detroit", date(2025, 11, 29), "rape"): (100, 200), ("Detroit", date(2025, 12, 13), "rape"): (120, 210), ("Detroit", date(2026, 12, 6), "rape"): (90, 115)}
    assert [(pair["last_year_then"], pair["before_that"]) for pair in printed.pairs(rows)] == [(110, 205)]


def test_a_count_that_falls_is_a_typing_error():
    some = [(date(2026, 3, 7), 100, 90), (date(2026, 3, 14), 10, 9), (date(2026, 3, 21), 120, 110)]
    assert printed.in_order(some) == [some[0], some[2]]


def test_no_comparison_crosses_a_change_of_categories():
    rows = {(name, day, "robbery"): counts for name in ("Baltimore", "Detroit") for day, counts in ((date(2024, 12, 28), (200, 220)), (date(2025, 12, 28), (180, 210)))}
    assert [(p["department"], p["last_year_then"], round(p["grew"], 3)) for p in printed.pairs(rows)] == [("Detroit", 200, 0.05)]


def test_a_jump_is_a_change_in_what_is_counted_and_not_late_cases():
    pair = lambda day, last, then: dict(department="Washington", crime="property", through=day, last_year=last, last_year_then=then)
    some = [pair(date(2026, 11, 2), 18683, 18690), pair(date(2026, 12, 4), 20334, 20338), pair(date(2026, 12, 23), 21294, 21300), pair(date(2026, 12, 28), 22315, 21590)]
    assert printed.steady(some) == some[:3]
    # Late cases are many in January and fewer each month, and that is not a jump. These are the rapes of Houston in 2025.
    late = [pair(date(2025, month, 28), last, then) for month, last, then in ((1, 56, 35), (2, 134, 100), (3, 197, 163), (7, 539, 482), (9, 696, 613), (11, 868, 808))]
    assert printed.steady(late) == late
    # One wrong table in the middle does not take the rest with it.
    assert printed.steady([some[0], pair(date(2026, 11, 20), 21500, 19500), some[1], some[2]]) == some[:3]


def test_chicago_counts_something_else_since_2026():
    old, new = (date(2025, 12, 14), 1691, 1708), (date(2026, 12, 13), 1903, 1890)
    rows = {("Chicago", day, crime): (this, last) for day, this, last in (old, new) for crime in ("rape", "robbery", "total")}
    assert {pair["crime"] for pair in printed.pairs(rows)} == {"robbery"}


def test_in_the_first_half_of_a_year_the_page_also_has_the_one_that_ended():
    old, before, last, new = date(2025, 12, 28), date(2026, 12, 20), date(2026, 12, 27), date(2027, 1, 3)
    assert printed.shown({old, before, last, new}, new) == [new, last]
    assert printed.shown({old, before, last}, date(2027, 2, 22)) == [last], "nothing of the new year yet"
    assert printed.shown({old, before, last, new}, date(2027, 7, 4)) == [new]
    assert printed.shown({date(2025, 12, 31), date(2026, 6, 30)}, last) == [date(2026, 6, 30)], "in December nobody writes about the year before"


def test_the_table_of_the_printed_reports_in_the_readme(monkeypatch):
    monkeypatch.chdir(ROOT)
    words = README.replace("\n", " ")
    rows, reports = printed.load()
    old = {key for key, (_, read) in reports.items() if read <= "2026-12-30"}          # each Monday adds more
    some = printed.pairs({key: counts for key, counts in rows.items() if key[:2] in old})
    assert f"We found {len(old):,} old reports of {len({name for name, _ in old})} departments" in words
    for crime, name in (("rape", "Rape"), ("aggravated assault", "Aggravated assault"), ("burglary", "Burglary"), ("robbery", "Robbery"), ("total", "All in the report")):
        s = printed.summary(some, crime)
        assert f"| {name} | {s['years']} | {s['up']} | {100 * s['grew']:+.1f}% | {100 * s['printed']:+.1f}% | {100 * s['same_age']:+.1f}% | {s['wrong_way']} |" in README
    oakland = next(p for p in some if (p["department"], p["crime"], p["through"]) == ("Oakland", "total", date(2026, 8, 23)))
    assert f"had crime down {-100 * oakland['printed']:.0f}% for the year" in words and f"it was down {-100 * oakland['same_age']:.0f}%" in words
    ours = next(p for p in some if (p["department"], p["crime"], p["through"]) == ("Los Angeles", "rape", date(2026, 12, 19)))
    assert f"rapes were down {-100 * ours['printed']:.1f}%, with {ours['this_year']:,} since January 1" in words
    assert f"about {ours['last_year_then']:,.0f} for the same dates, so they were up {100 * ours['same_age']:.1f}%" in words
    sheriff = [p for p in some if p["department"] == "Los Angeles County" and p["crime"] == "total"]
    assert f"in the {len(sheriff)} reports that we could compare" in words and all(0 <= p["last_year_then"] - p["last_year"] <= 1 for p in sheriff)
    for text in (words, PAGE):
        assert f"the newest report of {len(printed.NEWEST.keys() - printed.BY_NAME)} of them is read" in text


# --- The national survey ---

FIRST = """VIOLENT CRIME SURVEY – NATIONAL TOTALS
January 1 to September 30, 2026 and 2025
Totals in United States
66 of 67 Responding Agencies
Homicide 2026 45
United States 2026 2025 Homicide 2025 42
Homicide 45 42 Rape 2026 1,300
Rape 1,300 1,350
Robbery 2025 900
Robbery 850 900
Aggravated
3,100 3,000
Assault Agg Assault 2026 3,100
Canada 2026 2025
Homicide 104 124
Rape 9,999 9,999"""
SECOND = """United States Assault
2026 2025 2026 2025 2026 2025 2026 2025
Memphis Police 25 20 163 227 400 450 1,500 1,480
Prince George's County
10 12 1,137 1,123 450 450 1,600 1,520
Police
Milwaukee Police 4 10 10 N/A N/A N/A N/A N/A N/A
Canada
Toronto Police 1 2 3 4 5 6 7 8"""


def test_a_survey_is_read_and_its_departments_add_up():
    through = date(2026, 9, 30)
    rows, totals = survey.rows_of(SECOND, through), survey.totals(FIRST, 2026)
    assert {name for name, _, _ in rows} == {"Memphis", "Prince George's County", "Milwaukee"}                     # a name in two lines, and nothing of Canada
    assert rows["Memphis", through, "rape"] == (163, 227) and rows["Prince George's County", through, "aggravated assault"] == (1600, 1520)
    assert rows["Milwaukee", through, "murder"] == (10, 10) and ("Milwaukee", through, "rape") not in rows          # what it could not send
    assert totals == {"murder": (45, 42), "rape": (1300, 1350), "robbery": (850, 900), "aggravated assault": (3100, 3000)}
    assert survey.wrong(rows, totals) == []
    del rows["Memphis", through, "robbery"]
    rows["Springfield", through, "murder"] = 0, 0
    assert [text.split(":")[0] for text in survey.wrong(rows, totals)] == ["who is Springfield?", "robbery"]
    assert survey.department("Charlotte- Mecklenburg Police NC 3") == "Charlotte-Mecklenburg" and survey.department("Las Vegas Metropolitan Police Dept") == "Las Vegas"


def test_a_department_that_counts_something_else_is_out_for_every_crime():
    old, new = date(2025, 9, 30), date(2026, 9, 30)
    rows = {(name, day, crime): counts for name, rape, robbery in (("Reno", 110, 104), ("Salem", 110, 120), ("Boise", 160, 100)) for crime, last in (("rape", rape), ("robbery", robbery)) for day, counts in ((old, (100, 90)), (new, (105, last)))}
    good, out = survey.compared(list(survey.pairs(rows)))
    assert {name for _, name in out} == {"Salem", "Boise"} and {pair["department"] for pair in good} == {"Reno"}
    assert survey.add_up(good, new, "rape") == [1, 105, 110, 100]
    assert {name for _, name in survey.compared(list(survey.pairs(rows)), 0.03, 1.5)[1]} == {"Reno", "Salem", "Boise"}
    # In the survey to September 2026, San Antonio has 126 murders for 2025. A year before it had sent 83, and at the end of that year, 106.
    rows.update({("Reno", old, "murder"): (83, 92), ("Reno", new, "murder"): (80, 126), ("Reno", new, "rape"): (105, 110)})
    good, out = survey.compared(list(survey.pairs(rows)))
    assert ("Reno", "rape") in {(pair["department"], pair["crime"]) for pair in good} and "murder" not in {pair["crime"] for pair in good} and (new, "Reno") not in out


def national(through, limit=survey.MOVED, times=survey.TIMES, same=survey.SAME, crime="rape"):
    rows, _ = survey.load()
    good, _ = survey.compared(list(survey.pairs(rows)), limit, times, same)
    many, this, last, then = survey.add_up(good, through, crime)
    return many, 100 * (this / last - 1), 100 * (this / then - 1), good


def test_the_table_of_the_national_survey_in_the_readme(monkeypatch):
    monkeypatch.chdir(ROOT)
    words = README.replace("\n", " ")
    for name, through in (("January to September 2026", date(2026, 9, 30)), ("January to June 2026", date(2026, 6, 30)), ("January to March 2026", date(2026, 3, 31)), *((str(year), date(year, 12, 31)) for year in range(2025, 2020, -1))):
        (many, *rape, _), (_, *robbery, _) = national(through), national(through, crime="robbery")
        assert f"| {name} | {many} | " + " | ".join(f"{x:+.1f}%" for x in (*rape, *robbery)) + " |" in README, name
    whole = [counts for (_, day, crime), counts in survey.load()[0].items() if (day, crime) == (date(2026, 9, 30), "rape")]
    assert f"rapes {-100 * (sum(a for a, _ in whole) / sum(b for _, b in whole) - 1):.1f}%" in words
    *_, good = national(date(2026, 9, 30))
    low, high = survey.margin(good, date(2026, 9, 30), "rape")
    assert f"goes from {100 * low:.1f}% to {100 * high:+.1f}%" in words
    out = {day: published for day, (_, published, _) in survey.load()[1].items()}
    assert [out[date(year, month, day)] for month, day in ((9, 30), (6, 30), (3, 31)) for year in (2026, 2025)] == ["2026-11-12", "2025-11-03", "2026-08-01", "2025-08-01", "2026-05-06", "2025-05-05"]
    fell = [pair for pair in good if (pair["crime"], pair["through"]) == ("rape", date(2026, 9, 30)) and pair["printed"] < 0]
    assert f"In {sum(pair['same_age'] >= 0 for pair in fell)} of the {len(fell)} departments" in words
    first, now = ({crime: 100 * (1 - survey.add_up(good, date(2026, 9, 30), crime)[k] / survey.before_that(good, date(2026, 9, 30), crime)) for crime in ("rape", "robbery")} for k in (3, 2))
    assert f"it had rapes down {first['rape']:.1f}% for January to September 2025" in words and f"since then, that drop is {now['rape']:.1f}%" in words
    assert f"Robberies were down {first['robbery']:.1f}%, and now that drop is {now['robbery']:.1f}%" in words
    assert f"had grown in {survey.grown(good, date(2026, 9, 30), 'rape')} of the {survey.add_up(good, date(2026, 9, 30), 'rape')[0]} departments" in words


def test_the_drop_of_2026_is_not_there_with_any_limit(monkeypatch):
    monkeypatch.chdir(ROOT)
    limits = ((0.05, 1.25), (0.05, 1.5), (0.10, 1.35), (0.15, 2), (0.10, 1.5, 1.15), (0.10, 1.5, 1.5), (0.10, 1.5, math.inf), (99, 99, math.inf))
    for through in (date(2026, 3, 31), date(2026, 6, 30), date(2026, 9, 30)):
        for limit in limits:
            _, published, same_age, _ = national(through, *limit)
            assert published < 0 < same_age, (through, limit)
    words = " ".join(README.split())
    assert "rapes are up {:.1f}%, {:.1f}%, {:.1f}% and {:.1f}%. Without the rule of the FBI they are up {:.1f}%, and {:.1f}% with every department".format(*(national(date(2026, 9, 30), *limit)[2] for limit in (*limits[:4], *limits[-2:]))) in words


def test_a_department_that_sends_another_part_of_its_cases_is_out(monkeypatch):
    """San Jose and Fort Worth moved less than the other limits, and the FBI's numbers say that they count something else."""
    monkeypatch.chdir(ROOT)
    words, day = " ".join(README.split()), date(2026, 9, 30)
    base = [pair for pair in survey.compared(list(survey.pairs(survey.load()[0])), same=math.inf)[0] if pair["crime"] == "rape"]
    these = {pair["department"]: pair for pair in base if pair["through"] == day}
    assert survey.of_the_fbi(these["San Jose"]) == [(393, 583), (432, 441)] and "393 rapes for January to September 2024, or 67 for every 100" in words and "now sent 432, or 98 for every 100, so its first count of them, 362," in words
    gone, now = [pair for pair in base if survey.resent(pair)], {name for name, pair in these.items() if survey.resent(pair)}
    assert now == {"San Jose", "Fort Worth", "Arlington", "Baltimore County", "Minneapolis", "San Antonio", "Virginia Beach"} and all(name in words for name in now)
    assert f"It happened in {len(gone)} of {len(base):,} comparisons" in words
    # In the direction in which the count did not move, that part moves as far by chance.
    part = lambda pair: math.log(found[1][0] / found[1][1] / (found[0][0] / found[0][1])) if (found := survey.of_the_fbi(pair)) else 0
    other = [pair for pair in base if abs(math.log(1 + pair["grew"])) > math.log(survey.GREW) and part(pair) * pair["grew"] < 0 and abs(part(pair)) > math.log(survey.SAME)]
    assert f"In another {len(other)} that part moved as far" in words
    still = [abs(part(pair)) > math.log(survey.SAME) for pair in base if abs(pair["grew"]) < 0.02 and survey.of_the_fbi(pair)]
    assert round(100 * sum(still) / 2 / len(still)) == 5          # what the program says of its limit
    # What the correction says of the two of them.
    site = fbi_departments.load()[date(2026, 12, 15)]
    for name, first, now in (("San Jose", -3, -18), ("Fort Worth", -27, 21)):
        months = site[fbi_departments.SURVEY[name], "rape"]
        this, last = (sum(months[year, month] for month in range(1, 10)) for year in (2026, 2025))
        assert (round(100 * these[name]["same_age"]), round(100 * (this / last - 1))) == (first, now)
    assert "down 3% in San Jose, where the FBI's site has them down 18%, and down 27% in Fort Worth, where it has them up 21%" in words


def test_every_agency_of_the_fbi_comes_in_several_readings(monkeypatch, tmp_path):
    """A reading asks for what is missing, what does not answer is left for the next one, and a new version begins again in another file. The departments of the page go first."""
    monkeypatch.setattr(fbi_everyone, "FOLDER", tmp_path / "fbi")
    monkeypatch.setattr(fbi_everyone, "STATES", ["KS", "MO"])
    monkeypatch.setattr(fbi_departments, "KEPT", tmp_path / "kept.csv")
    monkeypatch.setattr(fbi_departments, "followed", lambda: ["MO0000005", "MO0000004"])
    towns, asked, busy, day = [f"MO000000{k}" for k in range(1, 6)], [], {"MO0000002", "KS"}, ["01/15/2027"]
    def lists(path, key, waits):
        if path.endswith("KS"):
            if "KS" in busy:
                raise TimeoutError
            return {"RILEY": [{"ori": "KS0000001", "agency_name": "Little Apple", "agency_type_name": "City", "counties": "RILEY", "state_abbr": "KS"}]}
        return {"BOONE": [{"ori": some, "agency_name": f"Town, {some[-1]}", "agency_type_name": "City", "counties": "BOONE", "state_abbr": "MO", "latitude": 1} for some in towns]}
    def answers(place, crime, since, until, key, waits):
        asked.append(place.removeprefix("agency/"))
        if asked[-1] in busy:
            raise TimeoutError
        if asked[-1] == "MO0000003":
            raise urllib.error.HTTPError("https://example.org", 404, "", {}, None)
        return {"cde_properties": {"last_refresh_date": {"UCR": day[0]}}, "offenses": {"actuals": {"Town Offenses": {"12-2025": 2, "01-2026": None, "02-2026": 0}}}}
    def read():
        asked.clear()
        fbi_everyone.fetch("key", minutes=1, answers=answers, lists=lists, slow=0)
        return sorted(asked[1:])                                             # the first question is what version the site has
    cases = {(2025, 12): 2, (2026, 2): 0}                                    # what the site leaves out is not a zero
    fbi_departments.save({date(2027, 1, 15): {("MO0000005", "rape"): {(2025, 12): 9}}})
    assert read() == towns[:4]                                               # the fifth one was already in the other file
    page = {("MO0000004", "rape"): cases, ("MO0000005", "rape"): {(2025, 12): 9}}
    assert fbi_departments.load() == {date(2027, 1, 15): page}
    first = {"MO0000001": cases, "MO0000003": {}, "MO0000004": cases, "MO0000005": {(2025, 12): 9}}
    assert fbi_everyone.load(date(2027, 1, 15)) == first
    assert [row["name"] for row in fbi_everyone.rows(tmp_path / "fbi" / "names.csv")] == [f"Town, {k}" for k in range(1, 6)]
    busy.clear()
    whole = {**first, "MO0000002": cases, "KS0000001": cases}
    assert read() == ["KS0000001", "MO0000002"] and fbi_everyone.load(date(2027, 1, 15)) == whole
    assert read() == []
    day[0] = "02/16/2027"
    assert read() == ["KS0000001", *towns] and len(fbi_everyone.load(date(2027, 2, 16))) == 6 and fbi_everyone.load(date(2027, 1, 15)) == whole
    assert fbi_departments.load() == {date(2027, 1, 15): page, date(2027, 2, 16): dict.fromkeys(page, cases)}
    monkeypatch.setitem(fbi_departments.SURVEY, "New York", "MO0000002")
    busy.add("MO0000002")
    day[0] = "03/16/2027"
    assert read() == [] and not fbi_everyone.load(date(2027, 3, 16))         # when the site does not even say which version it has, nothing changes
    waits = []
    def down(place, crime, since, until, key, some):
        waits.append(sum(some) / 60)
        raise TimeoutError
    fbi_everyone.fetch("key", answers=down, lists=lists, slow=0)
    assert len(waits) == 1 and 300 < waits[0] < 330                          # it goes on asking until the time is up, because the next reading is hours away
    assert fbi_everyone.left(towns, {"MO0000001": {}}, "one day")[:2] == ["MO0000005", "MO0000004"] and sorted(fbi_everyone.left(towns, {"MO0000005": {}}, "one day")) == towns[:4]


def test_every_agency_that_is_kept_has_a_name():
    numbers = {row["department"] for row in fbi_everyone.rows(fbi_everyone.FOLDER / "names.csv")}
    assert len(numbers) > 19000 and {row["state"] for row in fbi_everyone.rows(fbi_everyone.FOLDER / "names.csv")} >= set(fbi_everyone.STATES)
    for file in fbi_everyone.FOLDER.glob("20*.csv"):
        some = [row["department"] for row in fbi_everyone.rows(file)]
        assert len(some) == len(set(some)) and set(some) <= numbers | set(fbi_departments.followed()), file.name


def test_what_came_in_is_late_cases(monkeypatch):
    """The part of the FBI's cases that the counts of last year had at first, the one that they had a year later, and the one of the year before when it was that old."""
    monkeypatch.chdir(ROOT)
    def parts(same):
        base, found = [pair for pair in survey.compared(list(survey.pairs(survey.load()[0])), same=same)[0] if pair["crime"] == "rape"], {}
        for day in sorted({pair["through"] for pair in base}):
            known = [(pair, both) for pair in base if pair["through"] == day and (both := survey.of_the_fbi(pair))]
            before, its, last, theirs = (sum(both[year][k] for _, both in known) for year in (0, 1) for k in (0, 1))
            found[day] = 100 * sum(pair["last_year_then"] for pair, _ in known) / theirs, 100 * last / theirs, 100 * before / its
        return found
    every, clear = parts(math.inf), parts(survey.SAME)
    first, later, old = (round(sum(some) / len(some)) for some in zip(*every.values()))
    assert len(every) == 23 and all(a < b for a, b, _ in every.values())
    apart = {day: b - c for day, (_, b, c) in every.items()}
    assert round(max(map(abs, apart.values()))) == 6 and min(apart.values()) < 0 < max(apart.values()) and {round(apart[day]) for day in apart if day.year == 2026} == {4, 5}
    assert max(round(clear[day][1] - clear[day][2]) for day in clear if day.year == 2026) == 3
    page = (ROOT / "docs/index.html").read_text(encoding="utf-8").replace("’", "'")
    for text in (" ".join(README.split()), page):
        assert f"they had {first} rapes for every 100 that the FBI's site has now for the same months, on average. A year later they had {later}, and the counts of the year before had {old} when they were that old." in text


def test_late_cases_weigh_more_early_in_the_year(monkeypatch):
    monkeypatch.chdir(ROOT)
    *_, good = national(date(2026, 9, 30))
    grew = {month: [last / then - 1 for year in range(2021, 2027) if (year, month) != (2026, 12) for _, _, last, then in [survey.add_up(good, date(year, month, 31 if month in (3, 12) else 30), "rape")]] for month in (3, 6, 9, 12)}
    means = [100 * sum(some) / len(some) for some in grew.values()]
    assert means == sorted(means, reverse=True)
    assert "by {:.1f}% on average in the surveys to March, {:.1f}% to June, {:.1f}% to September and {:.1f}% in those of the whole year".format(*means) in README.replace("\n", " ")
    every = [g for some in grew.values() for g in some]
    assert min(every) > 0 and f"In the {len(every)} surveys since 2021" in README.replace("\n", " ") and f"by {100 * sum(every) / len(every):.1f}% on average" in README.replace("\n", " ")


# --- The Crime Index ---

def release(rows):
    """A file of the index with these rows: the department, the year, the month, if it is in the sample, and the seven counts."""
    head = ["id", "size", "year", "month", "sample", *(f"{crime}_{end}" for crime in crime_index.CRIMES for end in ("total", "ytd"))]
    return [",".join(head) + "\n"] + [",".join(map(str, [name, "", year, month, sample, *(n for count in counts for n in (count, "9999"))])) + "\n" for name, year, month, sample, *counts in rows]


def test_a_release_of_the_index_is_added_up_from_its_months():
    town, other, twice, state = "MO0100200", "TX1010100", "CA0010900", "MO"
    counts = lambda rape: (1, rape, 3, 4, 5, 6, 7)
    rows = [(name, year, month, 1, *counts(month if name == town else 2)) for name in (town, other) for year in (2025, 2026) for month in (1, 2, 3)]
    rows += [(twice, year, month, 1, *counts(rape)) for year in (2025, 2026) for month in (1, 2, 3) for rape in (8, 9)] + [(state, 2026, 3, 1, *counts(99))]
    rows = [row for row in rows if row[:3] != (other, 2025, 2)]                                                     # a month that is missing
    table = crime_index.months(release(rows), 2025)
    assert table.keys() == {town, other}                                                                           # not the states, and not a department that comes twice with other numbers
    assert crime_index.upto(table[town], 2026, 3) == [3, 6, 9, 12, 15, 18, 21] and crime_index.upto(table[other], 2025, 3) == [None] * 7
    new = crime_index.totals(table, 2026, 3)
    assert new[town, date(2026, 3, 31), "rape"] == (6, 6) and new[town, date(2026, 3, 31), "larceny"] == (18, 18)
    assert {name for name, _, _ in new} == {town}
    out = crime_index.months(release([(name, year, month, int(name == other), *some) for name, year, month, _, *some in rows]), 2025)
    assert crime_index.totals(out, 2026, 3) == {}, "neither has both: one is not in the sample, and the other has no February"


def test_a_town_with_no_case_is_compared_and_one_that_counts_something_else_is_not():
    old, new = date(2025, 10, 31), date(2026, 10, 31)
    rows = {}
    for name, crime, last, then in (("quiet", "rape", 1, 0), ("quiet", "burglary", 400, 398), ("late", "rape", 130, 100), ("other", "rape", 160, 100), ("other", "robbery", 80, 80), ("part", "robbery", 90, 80), ("part", "rape", 60, 60), ("shops", "larceny", 900, 700), ("shops", "rape", 55, 52), ("few", "robbery", 60, 40)):
        rows[name, old, crime], rows[name, new, crime] = (then, 77), (70, last)
    good, out = crime_index.compared(list(crime_index.pairs(rows)))
    assert {name for _, name in out} == {"other", "part"}                                                           # a rape count times 1.6, and robberies that moved 12%
    assert {(pair["department"], pair["crime"]) for pair in good} == {("quiet", "rape"), ("quiet", "burglary"), ("late", "rape"), ("shops", "rape"), ("few", "robbery")}     # the larcenies of a department can be out alone
    assert survey.add_up(good, new, "rape") == [3, 210, 1 + 130 + 55, 0 + 100 + 52]


def test_a_count_that_jumped_goes_with_what_it_was_and_with_the_whole_year():
    old, end, new = date(2025, 9, 30), date(2025, 12, 31), date(2026, 9, 30)
    rows = {("town", old, "murder"): (83, 92), ("town", end, "murder"): (106, 126), ("town", new, "murder"): (80, 126), ("town", old, "robbery"): (100, 90), ("town", new, "robbery"): (95, 140), ("town", old, "rape"): (100, 90), ("town", new, "rape"): (95, 108)}
    mine = [pair for pair in survey.pairs(rows) if pair["through"] == new]
    far = lambda pair: survey.jumped(pair) or pair["crime"] in survey.STEADY and abs(pair["grew"]) > survey.MOVED
    assert list(survey.leaps(mine, rows, far).items()) == [("robbery", [100, None]), ("murder", [83, 106])]                 # the one that leaves out the rest goes first, and late rapes are not a jump
    whole = [pair for pair in survey.pairs({("town", date(2025, 12, 31), "murder"): (60, 50), ("town", date(2026, 12, 31), "murder"): (70, 100)})]
    assert survey.leaps(whole, rows, far) == {"murder": [60, None]}, "in a survey of a whole year there is nothing else to look at"


def test_the_murders_of_nine_months_that_are_more_than_those_of_the_year(monkeypatch):
    monkeypatch.chdir(ROOT)
    rows, _ = survey.load()
    nine = {name: count[1] for (name, day, crime), count in rows.items() if (day, crime) == (date(2026, 9, 30), "murder")}
    more = [name for name, murders in nine.items() if murders >= survey.FEW and (name, date(2025, 12, 31), "murder") in rows and murders > rows[name, date(2025, 12, 31), "murder"][0]]
    assert len(more) == 1 and "one of them has more murders in the first nine months of 2025 than it had sent for the whole year" in " ".join(README.split())


def test_how_a_release_ended():
    day = date(2026, 2, 28)
    today = {("whole", "rape"): {(year, month): 10 * month + year - 2025 for year in (2025, 2026) for month in (1, 2)}, ("hole", "rape"): {(2026, 1): 1, (2026, 2): 1, (2025, 1): 1}}
    good = [dict(department=name, crime="rape", through=day) for name in ("whole", "hole", "gone")]
    assert crime_index.ended(good, today, day, "rape") == [1, 32, 30]


def test_the_last_release_has_every_month_that_was_compared(monkeypatch):
    monkeypatch.chdir(ROOT)
    rows, today, _, releases = crime_index.load()
    compared = {pair["through"] for pair in crime_index.pairs(rows)}
    needed = {(year, month) for day in compared for year in (day.year, day.year - 1) for month in range(1, day.month + 1)}
    assert needed <= {when for some in today.values() for when in some} and min(needed)[0] == crime_index.SINCE
    counts = lambda year: [("MO0100200", y, month, 1, *[y - 2020 + month] * 7) for y in range(2022, year + 1) for month in range(1, 13)]
    for year in (2024, 2027):                                                                                      # the first release that there is, and one of a year that has not come
        rows, today = {}, {}
        crime_index.add(release(counts(year)), year, 1, "", rows, today, {})
        assert rows["MO0100200", date(year, 1, 31), "rape"] == (year - 2019, year - 2020)
        assert (2024, 12) in today["MO0100200", "rape"]


def test_the_names_of_the_index():
    page = r'{\"id\":\"NY0303000\",\"name\":\"New York City\",\"state\":\"NY\",\"population\":8,\"type\":\"Agency\"}{\"id\":\"MO0100200\",\"name\":\"Columbia\",\"state\":\"MO\",\"type\":\"State UCR\"}{\"id\":\"TX1010000\",\"name\":\"Harris County\",\"state\":\"TX\",\"x\":1,\"type\":\"Crime Data Explorer\"}{\"id\":\"NJ0011200\",\"name\":\"Hamilton Township, Atlantic County\",\"state\":\"NJ\",\"type\":\"State UCR\"}'
    assert crime_index.named(page) == {"NY0303000": ("New York", "NY", "department"), "MO0100200": ("Columbia", "MO", "state"), "TX1010000": ("Harris County", "TX", "FBI"), "NJ0011200": ("Hamilton Township", "NJ", "state")}
    of = crime_index.sheriff
    assert of("TX1010000", "Harris County", "TX") and of("FL0160000", "Jacksonville", "FL") and not of("NY0290000", "Nassau County", "NY") and not of("MO0100200", "Columbia", "MO") and not of("KY0568000", "Louisville", "KY")


def test_the_table_of_the_index_in_the_readme(monkeypatch):
    monkeypatch.chdir(ROOT)
    *_, releases = crime_index.load()
    words, then = README.replace("\n", " "), sorted(release for release in releases if "2025-06" <= release <= "2026-10")
    results = {(row["release"], row["crime"]): row for row in table("results/index.csv")}
    pc = lambda row, a, b: f"{100 * (int(row[a]) / int(row[b]) - 1):+.1f}%".replace("+0.0%", "0.0%").replace("-0.0%", "0.0%")
    last = max(releases) == "2026-10"                                                                              # what the last release says is in the README as it was that day
    for release_, name in (("2025-06", "January to June 2025"), ("2025-12", "2025"), ("2026-01", "January 2026"), ("2026-04", "January to April 2026"), ("2026-07", "January to July 2026"), ("2026-10", "January to October 2026")):
        row = results[release_, "rape"]
        now = pc(row, "this_year_today", "last_year_today") + " " if release_ != "2026-10" else ""
        assert f"| {name} | {row['departments']} | {pc(row, 'this_year', 'last_year')} | {pc(row, 'this_year', 'last_year_as_it_was')} | {now if last else ''}" in README, name
    grew = [100 * float(results[r, "rape"]["last_year_grew"]) for r in ("2026-01", "2026-04", "2026-07", "2026-10")]
    assert "{:.0f}% with only January in, {:.1f}% to April, {:.1f}% to July and {:.1f}% to October".format(*grew) in words
    if last:
        off = lambda crime, key: sum(abs(float(results[r, crime][key]) - float(results[r, crime]["change_today"])) for r in then[:-1]) / len(then[:-1]) * 100
        assert f"In the {len(then) - 1} releases before the last one" in words
        assert f"{off('rape', 'printed_change'):.1f} points away from it, on average" in words and f"was {off('rape', 'same_age_change'):.1f} points away" in words
        assert f"For robberies they were {off('robbery', 'printed_change'):.1f} and {off('robbery', 'same_age_change'):.1f}" in words
        assert all(float(results[r, "rape"]["printed_change"]) < float(results[r, "rape"]["change_today"]) for r in then[:-1]), "always lower"


# --- How often each change was right ---

def test_an_old_number_is_settled_a_year_later():
    first, second, third = date(2024, 9, 30), date(2025, 9, 30), date(2026, 9, 30)
    # In the first town rapes come in late every year: 100 become 120, and nothing changed. The second one fell from 120 to 100, and its first count was short that year only.
    rows = {("late", first, "rape"): (100, 120), ("late", second, "rape"): (100, 120), ("late", third, "rape"): (100, 120),
            ("fell", first, "rape"): (100, 120), ("fell", second, "rape"): (100, 120), ("fell", third, "rape"): (90, 100), ("few", first, "rape"): (30, 40), ("few", second, "rape"): (30, 40), ("few", third, "rape"): (30, 40)}
    late, fell = sorted(record.settled(list(survey.pairs(rows))), key=lambda row: row["department"], reverse=True)
    assert [round(late[field], 3) for field in ("published", "first", "later", "grew")] == [-0.167, 0, 0, 0.2]
    assert [round(fell[field], 3) for field in ("published", "first", "later", "grew")] == [-0.167, 0, -0.167, 0.2]
    assert late["through"] == second and late["earlier"] is None
    row = lambda published, first, later, grew, earlier=None: dict(department="town", published=published, first=first, later=later, grew=grew, earlier=earlier)
    some = [row(-0.10, 0, -0.01, 0.1, 0.02), row(-0.10, 0, -0.09, 0.1, 0.0), row(-0.10, 0, -0.02, 0.1), row(0.10, 0, 0.09, -0.1), row(0.050, 0.055, 0.2, 0.1)]
    score = record.score(some)
    assert (score["grew"], score["again"], score["once"], score["fell"], score["all"]) == ([2, 3], [1, 1], [0, 1], [0, 1], 5), "the last one has less than a point between the two"


def test_how_much_a_count_had_grown_the_year_before():
    pair = lambda day, last, then: dict(department="town", crime="rape", through=day, last_year=last, last_year_then=then)
    some = [pair(date(2025, 12, 20), 110, 100), pair(date(2025, 11, 1), 200, 100), pair(date(2025, 1, 5), 300, 100), pair(date(2024, 12, 27), 400, 100)]
    assert printed.habit(some, "town", date(2026, 12, 28)) == {"habit": 0.1}, "the nearest day of that year"
    assert printed.habit(some, "town", date(2026, 8, 1)) == {} and printed.habit(some, "other", date(2026, 12, 28)) == {}
    assert printed.habit(some, "town", date(2026, 1, 1)) == {"habit": 2}, "not the one of five days before, which is of the year that had just ended"
    assert printed.habit([pair(date(2025, 12, 20), 55, 49)], "town", date(2026, 12, 28)) == {}, "with few cases it says nothing"


def test_how_often_each_change_was_right_in_the_readme(monkeypatch):
    monkeypatch.chdir(ROOT)
    words = " ".join(README.split())
    rows, reports = printed.load()
    until = lambda rows, day: {key: counts for key, counts in rows.items() if key[1] <= day}
    old = record.settle({key: counts for key, counts in rows.items() if reports[key[:2]][1] <= "2026-12-30"}, until(survey.load()[0], date(2026, 9, 30)), until(crime_index.load()[0], date(2026, 10, 31)))      # each Monday adds more
    seven = ("rape", "murder", "aggravated assault", "robbery", "burglary", "larceny", "car theft")
    of = lambda source, crime: record.score([row for row in old[source] if row["crime"] == crime]) if any(row["crime"] == crime for row in old[source]) else None
    scores = {(source, crime): of(source, crime) for source in old for crime in seven}
    assert f"There are {sum(s['all'] for s in scores.values() if s):,} that have had a year to settle" in words
    says = lambda pair: f"{pair[0]:,} of {pair[1]:,}"
    for crime, name in zip(seven, ("Rapes", "Murders", "Aggravated assaults", "Robberies", "Burglaries", "Larcenies", "Car thefts")):
        assert " ".join(f"| {name} | {' | '.join(says(scores[source, crime]['grew']) if scores[source, crime] else '' for source in old)} |".split()) in words, name
    fell = [[sum(s["fell"][k] for (where, _), s in scores.items() if where == source and s) for k in (0, 1)] for source in old]
    assert f"in any of the seven | {' | '.join(map(says, fell))} |" in README
    rape = scores["survey", "rape"]
    assert f"were {-rape['low'][0]:.1f} points too low, on average, and the ones from the first count were {-rape['low'][1]:.1f} points too low" in words
    assert f"missed by more than {rape['middle'][1]:.1f} points" in words
    assert "the first count was better {} times out of {}. If it had not, it was better {} times out of {}".format(*rape["again"], *rape["once"]) in words
    # With other limits for what counts as having grown the year before.
    known = [row for row in old["survey"] if row["crime"] == "rape" and row["earlier"] is not None and row["grew"] > 0 and abs(row["published"] - row["first"]) >= record.APART]
    share = lambda rows: 100 * record.better(rows)[0] / len(rows)
    groups = [[share([row for row in known if (row["earlier"] >= limit) == side]) for limit in (0, 0.01, 0.02, 0.03, 0.05)] for side in (True, False)]
    assert "from {:.0f}% to {:.0f}% in the first group, and from {:.0f}% to {:.0f}% in the second".format(*(f(group) for group in groups for f in (min, max))) in words


# --- The FBI's site ---

def an_answer(day, cases, people):
    rates = {when: None if n is None else round(1e5 * n / max(people[when], 1), 2) for when, n in cases.items()}
    return {"offenses": {"rates": {"United States Offenses": rates}, "actuals": {"United States Offenses": cases}}, "populations": {"participated_population": {"United States": people}}, "cde_properties": {"last_refresh_date": {"UCR": day}}}


def test_an_answer_of_the_fbi_is_read_by_month():
    answer = an_answer("12/15/2026", {"01-2025": 30, "01-2026": 20, "02-2026": None, "03-2026": 0}, {"01-2025": 300, "01-2026": 100, "02-2026": 90, "03-2026": 0})
    assert fbi.months(answer) == (date(2026, 12, 15), {(2025, 1): (10000, 30, 300), (2026, 1): (20000, 20, 100)})
    # The cases fell by a third, but they come from places with a third of the people, and there they doubled.
    assert round(fbi.change(fbi.months(answer)[1], [(2026, 1)]), 9) == 1
    # Without the cases, the rate is the one of the site, with its two decimals.
    assert fbi.rate((2.86, None, 316357161)) == 2.86 and round(fbi.rate((2.86, 9061, 316357161)), 4) == 2.8642


def test_a_version_of_the_fbi_is_added_once_and_whole():
    one, two = (an_answer(day, {"01-2025": 30, "01-2026": 20}, {"01-2025": 300, "01-2026": 100}) for day in ("12/15/2026", "01/20/2027"))
    versions = {}
    fbi.fetch(versions, lambda crime: one)
    assert list(versions) == [date(2026, 12, 15)] and versions[date(2026, 12, 15)].keys() == set(fbi.CRIMES.values())
    fbi.fetch(versions, lambda crime: one)
    assert len(versions) == 1
    versions[date(2026, 12, 15)].pop("murder")                                                                    # what was missing comes later
    fbi.fetch(versions, lambda crime: one)
    assert fbi.whole(versions[date(2026, 12, 15)])
    with pytest.raises(SystemExit):                                                                                # half of the crimes are of the new version, and the other half are still of another day
        fbi.fetch(versions, lambda crime: two if crime in ("rape", "robbery") else an_answer("01/19/2027", {}, {}))
    assert len(versions) == 1


def test_the_newest_months_of_the_fbi_in_the_readme(monkeypatch):
    monkeypatch.chdir(ROOT)
    words, versions = README.replace("\n", " "), fbi.load()
    first = versions[date(2026, 12, 15)]
    whens = [(year, month) for year in (2025, 2026) for month in range(1, 13)][:23]
    pc = lambda x: f"{100 * x:+.0f}%".replace("-0%", "0%").replace("+0%", "0%")
    beside = {crime: fbi.index_months(crime, whens) for crime in fbi.DRAWN}
    if beside["rape"][0] == "2026-10":                                                                             # the table has the last release of that day
        for year, month in ((2026, 11), (2026, 10), (2026, 9), (2026, 8), (2026, 6), (2026, 3), (2026, 1), (2025, 10), (2025, 7)):
            cells = [text for crime in fbi.DRAWN for text in (pc(fbi.change(first[crime], [(year, month)])), pc(beside[crime][2][year, month][0] / beside[crime][2][year, month][1] - 1) if (year, month) in beside[crime][2] else "")]
            assert f"| {calendar.month_name[month]} {year} | {' | '.join(cells)} |".replace("  ", " ") in README, (year, month)
        apart = {crime: {when: 100 * abs(fbi.change(first[crime], [when]) - (this / last - 1)) for when, (this, last) in beside[crime][2].items()} for crime in fbi.DRAWN}
        old = {crime: sum(some[2025, month] for month in range(1, 13)) / 12 for crime, some in apart.items()}
        assert f"They are {old['rape']:.0f} points apart on average in rapes and {old['robbery']:.0f} in robberies" in words
        assert {f"{some[2026, 10]:.0f}" for some in apart.values()} == {re.search(r"In October 2026 they are (\d+) points apart in both", words)[1]}
        assert f"those of the {beside['rape'][1]} departments of its last release that have every month since 2024, or {beside['robbery'][1]} for robberies" in words
    half = [100 * fbi.change(first[crime], [(2026, month) for month in range(1, 7)]) for crime in fbi.DRAWN]
    assert "added up to a drop of {:.1f}% in rapes and {:.0f}% in robberies".format(*map(abs, half)) in words and max(half) < 0
    assert "rapes had fallen 18.6% and robberies 19.6%" in words and "rapes had fallen 18.6% and robberies 19.6%" in PAGE


def test_every_department_of_the_page_was_in_one_of_the_last_two_releases(monkeypatch):
    monkeypatch.chdir(ROOT)
    page = json.loads((ROOT / "docs" / "index.json").read_text(encoding="utf8"))
    newest, years = {}, []
    for place in page["places"]:
        who = place["name"], place["state"]
        newest[who] = max(place["through"], newest.get(who, ""))
        years.append((*who, place["through"][:4]))
    assert len(newest) > 450 and {day[:7] for day in newest.values()} <= {release["month"] for release in page["releases"][-2:]}
    assert len(set(years)) == len(years), "two departments with one name"
    for place in page["places"]:
        assert place["name"] and place["source"] in ("state", "FBI", "department") and place["crimes"], place
        assert all(len(counts) in (2, 3) for counts in place["crimes"].values())
