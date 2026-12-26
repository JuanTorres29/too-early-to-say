# Too early to say

Many crimes are reported months or years after they happen, so the count of a year keeps growing long
after the year is over. Every January the year that just ended is compared with the one before, which has
had twelve more months to fill up, and it looks better than it was.

**[Watch a headline change its mind](https://juantorres29.github.io/too-early-to-say/)**, and then check
your own number: the page reads the open data of a city that publishes on Socrata or ArcGIS, or a CSV,
tells you whether this year can be compared yet, and gives you a sentence that will still be true next year.

[![Rapes in New York fell 7.2% in 2017, read in January 2018. Read now, they rose 2.4%.](docs/card.png)](https://juantorres29.github.io/too-early-to-say/)

## Two lines of the same police report

Every week the Chicago police publish
[a report](https://www.chicagopolice.org/wp-content/uploads/1_PDFsam_CompStat-Public-2025-Week-20.pdf) with
the crimes of the last seven days, beside those of the same days of the year before. We read the 65 reports
we could find, out of 76, from the week of March 24, 2025 to that of August 31, 2026:

| Last seven days against the year before | As printed | The same weeks, in the data of today |
| --- | ---: | ---: |
| Robbery | -34% | -32% |
| Sexual assault | -36% | -2% |

Robbery did fall by a third. Sexual assault did not: the report printed a fall in 62 of the 65 weeks, and
today those weeks are 30 falls, 30 rises and 5 ties. The line for the year so far was down in 57 of the 65
reports, and today it is up in 46.

The reports warn that their figures are preliminary. For sexual assault they have moved one way: up.

## It has been in the headlines

In the spring of 2024 the Oakland police had crime down 33%, and the mayor, the governor and several newsrooms
repeated it. In July the San Francisco Chronicle, which had printed it too,
[found the problem](https://governing.com/management-and-administration/oakland-overstates-reductions-in-crime-due-to-faulty-data):
the weekly report set an unfinished count of 2024 beside a finished count of 2023. It showed 17,969 crimes
against 26,903. The report of a year earlier, for almost the same dates, had 24,244, so at the same age the
fall was 26%. The Chronicle thought that the real one could be 20% or less.

## It is not one city, and it is not every crime

We rebuilt the same comparison in seven cities: the year that just ended against the one before, read on
January 15, and read now.

| | Times it was read | Too low | Points off, on average | Pointed the wrong way |
| --- | ---: | ---: | ---: | ---: |
| Rape | 65 | 65 | 7.3 | 20 |
| Fraud | 65 | 64 | 6.4 | 9 |
| Robbery | 65 | 51 | 0.1 | 1 |

Waiting does not fix it. A year later, the comparison for rape was still 2.2 points too low on average,
and only 13 of 53 were within one point: the year before keeps its head start.

## What to print instead

Put this year as it stands today beside last year as it stood a year ago. With both at the same age, the
comparison for rape was 2.5 points off instead of 7.3, and it pointed the wrong way 7 times in 64 instead
of 20 in 65. Then write the day of the reading, which keeps the sentence true when the count grows:

> As of December 24, 2026, there were 2,649 fraud cases in Seattle on record for January 1 to December 24.
> A year earlier there were 2,622 for the same dates, so the two are about the same.

The usual comparison would have said that fraud in Seattle fell 11%.

Ask first how they count. Many departments count a case on the day it was reported, and those numbers move
less. They move too, because cases are reclassified: Vital City found that
[all 95 monthly totals of major crime in New York](https://www.vitalcitynyc.org/real-crime-numbers-nyc-nypd/),
from 2018 to 2025, were later revised up, by 2.7% on average. Its advice to reporters takes five minutes:
look up what the press release of a year ago said.

## The first half of 2026, read again every week

The first reports on the year come out in July. On July 10, 2026, the usual comparison said that rapes in the
14 places below had fallen 5.7% from the first half of 2025. All that has happened to those months
since then is that more cases came in, and the fall is gone: the same comparison now says +0.3%. At the same
age they were up 7.3% in July, and they are up 7.0% today.

| January to June 2026 against 2025 | Places | Usual, on July 10 | Usual, now | Same age, on July 10 | Same age, now |
| --- | ---: | ---: | ---: | ---: | ---: |
| Rape | 14 | -5.7% | +0.3% | +7.3% | +7.0% |
| Fraud | 16 | -13.6% | -6.0% | -0.4% | -0.4% |
| Robbery | 16 | -15.3% | -15.0% | -14.9% | -14.7% |

The newest month moved the most. On July 10, rapes in June were down 11.2% from June of 2025, and now they are
down 0.3%.

Those places publish on Socrata, and it is there that we found the pattern. So we tried it again in 14 more, all
the ones we found on ArcGIS that keep both dates and have enough cases. The usual comparison moved there too, and
the one at the same age stayed where it was:

| January to June 2026 against 2025 | New places | Usual, on July 10 | Usual, now | Same age, on July 10 | Same age, now |
| --- | ---: | ---: | ---: | ---: | ---: |
| Rape | 8 | -11.1% | -6.3% | -1.9% | -1.9% |
| Fraud | 13 | -10.1% | -3.5% | -0.1% | -0.3% |
| Robbery | 11 | -16.6% | -16.5% | -16.4% | -16.4% |

[`results/first-half-2026.csv`](results/first-half-2026.csv) has the counts of each place and each week, and
[`first-half-2026-by-month.csv`](results/first-half-2026-by-month.csv) those of rape by month in the first 14.

## Where it is too early today

Every Monday the page reads the open police data of 31 places, in 19 states and Washington, D.C., and compares
this year with the last one, both ways. [See the last reading](https://juantorres29.github.io/too-early-to-say/#today), which
also gives the sentence to print for each place. On December 26, 2026:

| This year so far | Places with enough cases | Points between the two ways, on average | The usual one says it fell, and at the same age it did not |
| --- | ---: | ---: | ---: |
| Rape | 21 | 8.8 | 7 |
| Fraud | 29 | 8.5 | 10 |
| Robbery | 27 | 0.2 | 0 |

In New York, rapes from January to September were down 14.3% the usual way and 0.3% at the same age.

Each reading is added to [`results/readings.csv`](results/readings.csv), so in a year anybody can see how
each number ended.

## The check

[`docs/early.js`](docs/early.js) does the arithmetic, in the browser and with no dependencies. It asks the
portal how many cases of the same dates had been reported by each day, for this year and the six before,
and with that it does two things:

- It compares this year with the last one the usual way and at the same age.
- It tries both on the years before, to see how far each one ended from what the data say now.

A city may keep each year in its own data set, as New York and Louisville do: the check takes several links
at once and puts them together, even if their columns have other names. When the data begin in the middle of a
year, that year is left out.

It counts rows. In most places a row is a case, or one of the crimes of a case. In Nashville there is one for each
victim, so the page says robbery victims there. We left out rape in Fairfax County, where a single case has 75 rows.

Sometimes a portal takes in old cases of several years on a single day, as Chicago did with 789 sexual assaults on
September 9, 2026. That is a change in the records and not people who reported late. The check looks for those
days, counts their cases as if they had been there from the start, and says so in the sentence.

If the cases come in almost at once, it says that the number is good to print. With fewer than 50 cases, or
when chance alone explains the change, it says that too. A city that is not on Socrata or ArcGIS, or whose
portal does not let other pages read it, can be checked with a CSV that has the two dates in each row. The file
is read on your computer and goes nowhere.

## How the counts were rebuilt

Each case has the day it happened and the day it was reported, so the count of any past day can be rebuilt.
Chicago does not publish the day of the report: there it is the day each row entered the portal.

- A case also needs some days to go from the police to the portal. That is counted only in Chicago, so the
  readings of January were lower than these.
- Cases that were removed or reclassified are not in the data any more. A past reading is rebuilt with the
  cases that are there today.
- The 789 old sexual assaults that Chicago added in September 2026 are in the counts of today. Without them, rape
  is still too low in 65 of 65 readings, by 7.2 points instead of 7.3, and the 65 weeks of the reports are 28
  falls, 29 rises and 8 ties.
- Not every city can be read this way. Some erase their data and load them again every day, so the day a row
  came in says nothing. Others only publish the day of the report, or leave out sexual crimes.
- Rape is each city's own category. New York's law widened it in September 2024, so part of that year's
  rise is the law.
- Los Angeles stops in 2023, before its police changed their system, and its fraud is identity theft.
- New York is compared up to 2024, because its file ends in 2025. Chicago begins in 2016, when it loaded
  its data again.
- The comparison at the same age misses when people start to report sooner or later than before. In New
  York it gave a rise of 14.4% for 2022, and the data now say 7.9%.

| City | Data | Years compared |
| --- | --- | --- |
| New York | [NYPD Complaint Data Historic](https://data.cityofnewyork.us/d/qgea-i56i) | 2013 to 2024 |
| Los Angeles | [Crime Data from 2020 to 2024](https://data.lacity.org/d/2nrs-mtv8) | 2021 to 2023 |
| Chicago | [Crimes - 2001 to Present](https://data.cityofchicago.org/d/ijzp-q8t2) | 2016 to 2025 |
| Seattle | [SPD Crime Data: 2008-Present](https://cos-data.seattle.gov/d/tazs-3rd5) | 2013 to 2025 |
| Austin | [Crime Reports](https://datahub.austintexas.gov/d/fdj4-gpfu) | 2013 to 2025 |
| Colorado Springs | [Crime Level Data](https://policedata.coloradosprings.gov/d/bc88-hemr) | 2017 to 2025 |
| Mesa | [Police Criminal Offenses 2020-present (Public)](https://citydata.mesaaz.gov/d/t445-fism) | 2021 to 2025 |

All of them were read on December 26, 2026. This repository keeps only counts, never a case.

## Run it

```
python -m study.summary                     # the seven cities: results/comparisons.csv, settling.csv and summary.json
python -m study.weekly                      # the 65 reports: results/weekly.csv
python -m study.page                        # what the page draws: docs/data.json
python -m pytest -q tests                   # the study
node --test tests/early.test.mjs            # the check that runs in the browser
node study/watch.mjs                        # the 31 places as they stand today: docs/watch.json and results/readings.csv
node study/half.mjs                         # the first half of 2026, week by week: results/first-half-2026.csv and docs/half.json
node study/months.mjs                       # rapes by month: results/first-half-2026-by-month.csv
python -m http.server --directory docs      # the page
```

It needs Python 3.11 or later and Node 18 or later, with nothing else for the study. `python -m study.download` reads the
portals again, and `python -m study.reports` the PDFs of Chicago, with `pdfplumber`.

The code is under the [MIT license](LICENSE). The counts come from public data, and each city sets its terms.
The fonts are Libre Franklin and Newsreader, under the SIL Open Font License.
