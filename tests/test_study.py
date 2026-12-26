"""The method against a made-up city, and the numbers that are written in words against the results."""
import csv
import json
import pathlib
import re
from datetime import date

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
