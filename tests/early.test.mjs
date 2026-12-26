// The part that runs in the browser: against the study, against made-up cases, and against the odd things people paste.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ENTERED, address, check, day, fromTable, guess, plusDays, plusYears, table } from '../docs/early.js';

const rows = (path) => { const { header, body } = table(readFileSync(new URL(path, import.meta.url), 'utf8')); return body.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i]]))); };

test('it gives the same three numbers as the study, in all the comparisons', () => {
  const cases = {};
  for (const r of rows('../data/cities.csv')) ((cases[`${r.city}|${r.crime}`] ??= {})[r.happened] ??= []).push([r.reported, +r.cases]);
  let compared = 0;
  for (const r of rows('../results/comparisons.csv')) {
    const list = cases[`${r.city}|${r.crime}`];
    const c = check([list[r.year], list[r.year - 1], []], `${+r.year + 1}-01-15`);
    assert.ok(Math.abs(c.usual - r.read) < 1e-6, `${r.city} ${r.crime} ${r.year}`);
    if (r.same_age) { assert.ok(Math.abs(c.fair - r.same_age) < 1e-6); compared++; }
  }
  assert.equal(compared, 192);
});

/** The same number of cases every year. Half are reported the same day, the other half a year later. */
const slow = (years, perYear) => Array.from({ length: years }, (_, k) => { const d = plusYears('2025-06-30', -k); return [[d, perYear / 2], [plusDays(d, 365), perYear / 2]]; });

test('nothing changed, the usual comparison says it fell by half, and the fair one says that nothing changed', () => {
  const c = check(slow(7, 1000), '2026-01-01');
  assert.equal(c.usual, -0.5);
  assert.equal(c.fair, 0);
  assert.equal(c.arrived, 0.5);
  assert.equal(c.verdict, 'early');
  assert.deepEqual(c.past.map((p) => [p.back, p.read, p.fair, p.now]), [[1, -0.5, 0, 0], [2, -0.5, 0, 0], [3, -0.5, 0, 0], [4, -0.5, 0, 0], [5, -0.5, 0, 0]]);
});

test('when every case comes in at once, it says that the number is good', () => {
  const quick = Array.from({ length: 7 }, (_, k) => [[plusYears('2025-06-30', -k), 1000 + 100 * k]]);
  const c = check(quick, '2026-01-01');
  assert.equal(c.verdict, 'settled');
  assert.ok(Math.abs(c.usual - (1000 / 1100 - 1)) < 1e-12);
  assert.equal(c.usual, c.fair);
});

test('with a handful of cases, or without history, it does not decide', () => {
  assert.equal(check(slow(7, 60), '2026-01-01').verdict, 'few');
  assert.equal(check(slow(7, 1000), '2026-01-01', '2025-11-01').verdict, 'unknown');
});

test('a reading from before the portal kept the dates is left out', () => {
  const c = check(slow(7, 1000), '2026-01-01', '2023-06-01');
  assert.deepEqual(c.past.map((p) => p.back), [1, 2]);
  assert.ok(Number.isNaN(c.past[1].fair));
});

test('the link of a data set, in the ways people copy it', () => {
  const chicago = { domain: 'data.cityofchicago.org', id: 'ijzp-q8t2' };
  for (const link of ['https://data.cityofchicago.org/Public-Safety/Crimes-2001-to-Present/ijzp-q8t2/about_data', 'data.cityofchicago.org/d/ijzp-q8t2', ' https://data.cityofchicago.org/resource/ijzp-q8t2.json?$limit=5 '])
    assert.deepEqual(address(link), chicago);
  assert.equal(address('https://example.org/crime'), null);
});

test('it finds the two dates by the names of the columns', () => {
  const c = (...names) => names.map((name) => ({ field: name.toLowerCase().replaceAll(' ', '_'), name }));
  const of = (dates, texts = ['Offense Description']) => guess(c(...dates), c(...texts));
  assert.deepEqual(of(['CMPLNT_FR_DT', 'CMPLNT_TO_DT', 'RPT_DT'], ['OFNS_DESC', 'KY_CD']), { happened: 'cmplnt_fr_dt', reported: 'rpt_dt', kind: 'ofns_desc' });
  assert.deepEqual(of(['Report DateTime', 'Offense Date']), { happened: 'offense_date', reported: 'report_datetime', kind: 'offense_description' });
  assert.deepEqual(of(['Date Rptd', 'DATE OCC'], ['Crm Cd Desc']), { happened: 'date_occ', reported: 'date_rptd', kind: 'crm_cd_desc' });
  assert.equal(of(['Report DateTime', 'Offense Date'], ['NIBRS Crime Against Category', 'NIBRS Offense Code', 'NIBRS Offense Code Description']).kind, 'nibrs_offense_code_description');
  assert.equal(of(['Occurred', 'Reported'], ['Index Crime Category', 'CrimeCode', 'CrimeCodeDescription', 'Location Type']).kind, 'crimecodedescription');
  assert.deepEqual(of(['Date', 'Updated On'], ['Case Number', 'Description', 'Location Description', 'Primary Type']), { happened: 'date', reported: ENTERED, kind: 'primary_type' });
  assert.deepEqual(of(['CRASH DATE'], ['Borough']), { happened: 'crash_date', reported: ENTERED, kind: 'borough' });
});

test('a table from the computer: quotes, commas, Windows line ends and dates of the United States', () => {
  const t = table('﻿happened,reported,kind\r\n1/5/2025,1/6/2025 10:00,"Theft, ""big"""\r\n2024-01-05,2025-03-01,THEFT\r\nnever,2025-01-01,theft\r\n');
  assert.deepEqual(t.header, ['happened', 'reported', 'kind']);
  assert.equal(t.body[0][2], 'Theft, "big"');
  assert.deepEqual(fromTable(t, { happened: 'happened', reported: 'reported', kind: 'kind', words: ['theft'], from: '2025-01-01', to: '2025-12-31', years: 1 }), [[['2025-01-06', 1]], [['2025-03-01', 1]]]);
  assert.deepEqual([day('02/29/2024'), day('12/31/26'), day('Jan 5'), day('')], ['2024-02-29', '2026-12-31', '', '']);
});
