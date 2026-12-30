"""The method against a made-up city, and the numbers that are written in words against the results."""
import csv
import json
import pathlib
import re
from datetime import date

from study import printed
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


def test_the_table_of_the_printed_reports_in_the_readme(monkeypatch):
    monkeypatch.chdir(ROOT)
    words = README.replace("\n", " ")
    rows, reports = printed.load()
    old = {key for key, (_, read) in reports.items() if read <= "2026-12-26"}          # each Monday adds more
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
