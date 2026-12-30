// The part that runs in the browser: against the study, against made-up cases, and against the odd things people paste.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ENTERED, address, caught, check, day, fromTable, guess, layer, loads, open, periods, plusDays, plusYears, shape, span, table, yearAt } from '../docs/early.js';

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

test('old cases that a portal adds at once are not people who reported late', () => {
  const day = '2025-09-09', list = slow(7, 1000).map((l) => [...l, [day, 80]]);           // the load has 80 cases of each year, this one included
  const c = check(list, '2026-01-01');
  assert.deepEqual(loads(list, '2026-01-01').map((l) => l.day), [day]);
  assert.equal(c.now, 580);
  assert.equal(c.last, 1080);
  assert.equal(c.lastThen, 580);                                                              // 500 that were in by then, and the 80
  assert.equal(c.fair, 0);
  assert.deepEqual(c.added, [[day, 80]]);
  assert.deepEqual(c.past.map((p) => [p.fair, p.now]), Array(5).fill([0, 0]));
  assert.deepEqual(check(list, day).added, []);                                               // that morning nobody could know
});

test('many old cases of one year alone on a day are left as they are', () => {
  const list = slow(7, 1000);
  list[2].push(['2025-09-09', 80]);
  assert.deepEqual(loads(list, '2026-01-01'), []);
});

test('when a portal loads everything again, it cannot tell what it had before', () => {
  const again = slow(7, 1000).map((l) => [['2025-09-09', l.reduce((s, [, n]) => s + n, 0)]]);
  const c = check(again, '2026-01-01');
  assert.equal(c.verdict, 'unknown');
  assert.equal(c.start, '2025-09-09');
  assert.ok(Number.isNaN(c.fair));
});

test('a data set with only one year is not a rise', () => {
  assert.equal(check([[['2026-01-05', 400]], [['2026-01-05', 3]], []], '2026-06-01').verdict, 'alone');
});

test('a year that the data only have in part is not compared, and one that came in with the first load is', () => {
  const steady = (year, first, cases) => Array.from({ length: cases }, (_, n) => [plusDays(`${year}-01-01`, first + Math.floor((n * (365 - first)) / cases)), 1]);
  const cut = [steady(2026, 0, 300), steady(2025, 0, 300), steady(2024, 0, 300), steady(2023, 340, 60)];                    // the file begins on December 7, 2023
  assert.deepEqual(check(cut, '2027-01-01', '2024-01-06').past.map((p) => p.back), [1, 2]);
  assert.deepEqual(check(cut, '2027-01-01', '2024-01-06', '2026-01-01').past.map((p) => p.back), [1]);
  assert.equal(check([cut[0], steady(2025, 200, 200)], '2027-01-01', '2025-08-19', '2026-01-01').verdict, 'alone');          // last year is not whole
  const loaded = [cut[0], cut[1], [['2024-06-01', 150], ...steady(2024, 152, 150)]];                                          // the first half of 2024 came in with the first load
  assert.deepEqual(check(loaded, '2027-01-01', '2024-07-01', '2026-01-01').past.map((p) => [p.back, p.now]), [[1, 0]]);
});

test('a reading from before the portal kept the dates is left out', () => {
  const c = check(slow(7, 1000), '2026-01-01', '2023-06-01');
  assert.deepEqual(c.past.map((p) => p.back), [1, 2]);
  assert.ok(Number.isNaN(c.past[1].fair));
});

test('in January and February people still write about the year that ended', () => {
  assert.deepEqual(['2026-12-28', '2026-12-31', '2027-01-01', '2027-02-28', '2027-03-01'].map(yearAt), [['2026-01-01', '2026-12-28'], ['2026-01-01', '2026-12-31'], ['2026-01-01', '2026-12-31'], ['2026-01-01', '2026-12-31'], ['2027-01-01', '2027-03-01']]);
});

test('the link of a data set, in the ways people copy it', () => {
  const chicago = { domain: 'data.cityofchicago.org', id: 'ijzp-q8t2' };
  for (const link of ['https://data.cityofchicago.org/Public-Safety/Crimes-2001-to-Present/ijzp-q8t2/about_data', 'data.cityofchicago.org/d/ijzp-q8t2', ' https://data.cityofchicago.org/resource/ijzp-q8t2.json?$limit=5 '])
    assert.deepEqual(address(link), chicago);
  assert.equal(address('https://example.org/crime'), null);
});

test('the links of ArcGIS: the service, its page in ArcGIS Online and its page in the hub of a city', () => {
  const id = '68c6de8cf6a047e888ceb6f507010851';
  assert.deepEqual(layer('https://services.arcgis.com/afSMGVsC7QlRK1kZ/arcgis/rest/services/Crime_Data/FeatureServer/0'), { service: 'https://services.arcgis.com/afSMGVsC7QlRK1kZ/arcgis/rest/services/Crime_Data/FeatureServer', number: '0' });
  assert.deepEqual(layer('http://maps2.dcgis.dc.gov/dcgis/rest/services/FEEDS/MPD/MapServer/41/query?where=1%3D1'), { service: 'https://maps2.dcgis.dc.gov/dcgis/rest/services/FEEDS/MPD/MapServer', number: '41' });
  assert.deepEqual(layer('gis.city.gov/arcgis/rest/services/Police/FeatureServer/'), { service: 'https://gis.city.gov/arcgis/rest/services/Police/FeatureServer', number: undefined });
  assert.deepEqual(layer(`https://www.arcgis.com/home/item.html?id=${id}`), { item: id, number: undefined });
  assert.deepEqual(layer(`https://www.arcgis.com/home/item.html?id=${id}&sublayer=3#data`), { item: id, number: '3' });
  assert.deepEqual(layer(`https://opendata.city.gov/datasets/${id}_2/explore?location=44.9,-93.2`), { item: id, number: '2' });
  assert.deepEqual(layer('https://opendata.dc.gov/datasets/DCGIS::crime-incidents-in-2026/about'), { hub: 'opendata.dc.gov', page: 'crime-incidents-in-2026' });
  assert.deepEqual(layer('https://data-city.hub.arcgis.com/maps/datasets/crime-data-2025'), { hub: 'data-city.hub.arcgis.com', page: 'crime-data-2025' });        // data-2025 looks like an address of Socrata
  for (const socrata of ['https://data.cityofchicago.org/Public-Safety/Crimes-2001-to-Present/ijzp-q8t2/about_data', 'https://data.cityofnewyork.us/d/5uac-w243', 'crime in my city']) assert.equal(layer(socrata), null);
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
  assert.deepEqual(of(['incident_datetime', 'created_at', 'updated_at'], ['case_number', 'nibrs_code', 'nibrs_code_name', 'block_address', 'city']), { happened: 'incident_datetime', reported: 'created_at', kind: 'nibrs_code_name' });
  assert.deepEqual(of(['Occurred From Date', 'Occurred Through Date', 'Date Reported', 'Disposition Date'], ['Case Number', 'Disposition', 'Index Crime Category', 'Statute or Ordinance Description', 'Crime Code', 'Crime Code Description', 'Crime Location']), { happened: 'occurred_from_date', reported: 'date_reported', kind: 'crime_code_description' });
  assert.deepEqual(of(['Date Rptd', 'Date OCC'], ['CaseNo', 'AREA NAME', 'NIBR Code', 'NIBR Description', 'Crime Against', 'Premise Desc', 'Weapon Desc', 'Status Desc', 'Hate Crime']), { happened: 'date_occ', reported: 'date_rptd', kind: 'nibr_description' });
});

test('a table from the computer: quotes, commas, Windows line ends and dates of the United States', () => {
  const t = table('﻿happened,reported,kind\r\n1/5/2025,1/6/2025 10:00,"Theft, ""big"""\r\n2024-01-05,2025-03-01,THEFT\r\nnever,2025-01-01,theft\r\n');
  assert.deepEqual(t.header, ['happened', 'reported', 'kind']);
  assert.equal(t.body[0][2], 'Theft, "big"');
  assert.deepEqual(fromTable(t, { happened: 'happened', reported: 'reported', kind: 'kind', words: ['theft'], from: '2025-01-01', to: '2025-12-31', years: 1 }), [[['2025-01-06', 1]], [['2025-03-01', 1]]]);
  assert.deepEqual([day('02/29/2024'), day('12/31/26'), day('Jan 5'), day('')], ['2024-02-29', '2026-12-31', '', '']);
});

test('dates that a portal keeps as text', () => {
  assert.equal(shape(['2026-12-24 00:00:00.0000000', '2025-01-02']), 'iso');
  assert.equal(shape(['11/30/2026 22:05', '01/02/2026']), 'us');
  assert.equal(shape(['11/30/2026', '2026-12-24']), undefined);
  assert.equal(shape([]), undefined);
});

/** A portal with two data sets, one for each year. The second has other names, and its dates are text. */
function portal() {
  const column = (dataTypeName) => (name) => ({ name, fieldName: name.toLowerCase().replaceAll(' ', '_'), dataTypeName }), date = column('calendar_date'), text = column('text');
  const sets = {
    'aaaa-2026': { name: 'Crimes of 2026', columns: [date('Offense Date'), date('Report Date'), text('Offense')], sample: [], days: { 0: [['2026-02-01', 60]], 1: [['2026-01-03', 5]] }, span: ['2026-01-01', '2026-06-30'] },
    'bbbb-2025': { name: 'Crimes of 2025', columns: [text('From Date'), text('Reported Date'), text('Crime')], sample: [{ from_date: '01/31/2025 10:00', reported_date: '02/01/2025', crime: 'Theft' }], days: { 1: [['2025-02-01', 80]] }, span: ['2025-01-01', '2025-12-31'] },
  };
  const asked = [];
  globalThis.fetch = async (url) => {
    const [, id] = url.match(/([a-z]{4}-\d{4})\.json/), set = sets[id], query = decodeURIComponent(url.split('$query=')[1] ?? ''), reply = (body) => ({ ok: true, json: async () => body });
    if (url.includes('/api/views/')) return reply({ name: set.name, columns: set.columns });
    if (!query) return reply(set.sample);
    asked.push([id, query]);
    if (query.includes('max(')) return reply([{ first: set.span[0], last: set.span[1] }]);
    if (query.includes('AS value')) return reply([{ value: 'THEFT', cases: '7' }]);
    const back = 2026 - +query.match(/>= '(\d{4})/)[1];
    return reply((set.days[back] ?? []).map(([d, cases]) => ({ day: d, cases: String(cases) })));
  };
  return asked;
}

test('a city that keeps each year in its own data set, with other names for the columns', async () => {
  const real = globalThis.fetch, asked = portal();
  try {
    const data = await open('https://data.city.gov/d/aaaa-2026, https://data.city.gov/d/bbbb-2025');
    assert.deepEqual(data.sets.map((s) => s.name), ['Crimes of 2026', 'Crimes of 2025']);
    assert.deepEqual(data.guess, { happened: 'offense_date', reported: 'report_date', kind: 'offense' });
    assert.deepEqual(await span(data, 'offense_date', 'report_date'), { reading: '2026-07-01', lastCase: '2026-06-30', first: '2025-01-01' });
    const lists = await periods(data, { happened: 'offense_date', reported: 'report_date', kind: 'offense', words: ['theft'], from: '2026-01-01', to: '2026-06-30', years: 1 });
    assert.deepEqual(lists, [[['2026-02-01', 60]], [['2026-01-03', 5], ['2025-02-01', 80]]]);
    const c = check(lists, '2026-07-01', '2025-01-31');
    assert.deepEqual([c.now, c.last, c.lastThen], [60, 85, 80]);
    assert.deepEqual(await caught(data, 'offense', ['theft']), [['THEFT', 14]]);
    const second = asked.filter(([id]) => id === 'bbbb-2025').map(([, query]) => query);
    assert.ok(second.every((query) => !/offense|report_date/.test(query)), 'the second data set is asked with its own columns');
    assert.ok(second.some((query) => query.includes("substring(`from_date`,7,4) || '-' || substring(`from_date`,1,2)")));
  } finally { globalThis.fetch = real; }
});

/** A city on ArcGIS: this year in its hub, and last year in a server of its own that has other names and sends two groups at a time. */
function arcgis() {
  const time = Date.parse, asked = [], hosted = 'https://services.arcgis.com/abc/arcgis/rest/services/Crimes/FeatureServer', own = 'https://gis.city.gov/arcgis/rest/services/Police/MapServer';
  const field = (name, type, alias = name) => ({ name, type: `esriFieldType${type}`, alias });
  const sets = {
    [`${hosted}/4`]: { name: 'Crimes of 2026', objectIdField: 'FID', fields: [field('FID', 'OID'), field('Rep_Date', 'Date', 'Date reported'), field('Occ_Date', 'Date', 'Date occurred'), field('Offense', 'String')], days: { 2026: [['2026-02-01', 60]], 2025: [['2026-01-03', 5]] }, ends: ['2026-01-01T12:00Z', '2026-07-01T03:00Z'], zone: { timeZoneIANA: 'America/New_York' }, names: ['EXPR_1', 'EXPR_2', 'EXPR_3', 'cases'] },
    [`${own}/7`]: { name: 'Crimes of 2025', fields: [field('OBJECTID', 'OID'), field('REPORTDATE', 'Date'), field('FROMDATE', 'Date'), field('CRIME', 'String')], days: { 2025: [['2025-02-01', 80], ['2025-03-01', 7], ['2026-01-05', 3]] }, ends: ['2025-01-01T12:00Z', '2026-01-05T12:00Z'], names: ['EXPR1', 'EXPR2', 'EXPR3', 'CASES'] },
  };
  globalThis.fetch = async (url) => {
    const { origin, pathname, searchParams: q } = new URL(url), path = origin + pathname, reply = (body) => ({ ok: true, json: async () => body }), where = q.get('where') ?? '';
    if (pathname.startsWith('/api/search')) return reply({ features: [{ properties: { title: 'A map of crimes', url: null } }, { properties: { title: 'Crimes of 2024', url: `${hosted}/9` } }, { properties: { title: 'Crimes of 2026', url: hosted } }] });
    if (path === hosted) return reply({ layers: [{ id: 0, name: 'Beats' }, { id: 4, name: 'Crimes of 2026' }], tables: [] });
    if (path.endsWith('/closed/FeatureServer/0')) return reply({ error: { code: 499, message: 'Token Required' } });
    const [base] = path.split('/query'), set = sets[base];
    if (base === path) return reply({ ...set, dateFieldsTimeReference: set.zone });
    asked.push([base.at(-1), where, q.get('groupByFieldsForStatistics') ?? '', q.get('outStatistics')]);
    if (q.get('outStatistics').includes('max')) return reply({ features: [{ attributes: { MIN_DAY: time(set.ends[0]), MAX_DAY: time(set.ends[1]) } }] });
    if (!q.get('groupByFieldsForStatistics').includes('EXTRACT')) return reply({ features: [{ attributes: { [set.names[3]]: 7, Kind: 'THEFT' } }] });
    const limits = [...where.matchAll(/REPORTDATE (>=|<) DATE '([\d-]+)'/g)], days = (set.days[where.match(/>= DATE '(\d{4})/)[1]] ?? []).filter(([d]) => limits.every(([, sign, day]) => (sign === '<' ? d < day : d >= day)));
    return reply({ exceededTransferLimit: set.names[3] === 'CASES' && !limits.length && days.length > 2, features: days.slice(0, limits.length ? 9 : 2).map(([d, cases]) => ({ attributes: Object.fromEntries([[set.names[3], cases], ...d.split('-').map((v, n) => [set.names[n], +v])]) })) });
  };
  return asked;
}

test('a city on ArcGIS, by the page of its hub and by the address of its own server', async () => {
  const real = globalThis.fetch, asked = arcgis();
  try {
    const data = await open('https://opendata.city.gov/datasets/CITY::crimes-of-2026/about https://gis.city.gov/arcgis/rest/services/Police/MapServer/7');
    assert.deepEqual(data.sets.map((s) => [s.name, s.domain, s.zone]), [['Crimes of 2026', 'services.arcgis.com', 'America/New_York'], ['Crimes of 2025', 'gis.city.gov', 'UTC']]);
    assert.deepEqual(data.guess, { happened: 'Occ_Date', reported: 'Rep_Date', kind: 'Offense' });
    assert.deepEqual(await span(data, 'Occ_Date', 'Rep_Date'), { reading: '2026-07-01', lastCase: '2026-06-30', first: '2025-01-01' });       // three in the morning in London is still June 30 there
    const lists = await periods(data, { happened: 'Occ_Date', reported: 'Rep_Date', kind: 'Offense', words: ["driver's"], from: '2026-01-01', to: '2026-06-30', years: 1 });
    assert.deepEqual(lists, [[['2026-02-01', 60]], [['2026-01-03', 5], ['2025-02-01', 80], ['2025-03-01', 7], ['2026-01-05', 3]]]);          // the server sent two of three: it is asked year by year
    assert.deepEqual(await caught(data, 'Offense', ['theft']), [['THEFT', 14]]);
    const second = asked.filter(([set]) => set === '7');
    assert.ok(second.every(([, where, groups]) => !/Occ_Date|Rep_Date|Offense/.test(where + groups)), 'the second is asked with its own columns');
    assert.ok(second.some(([, where]) => where === "FROMDATE >= DATE '2025-01-01' AND FROMDATE < DATE '2025-07-01' AND (upper(CRIME) like '%DRIVER''S%')"));
    assert.ok(asked.filter(([set, , groups]) => set === '4' && groups).every(([, , , count]) => count.includes('"FID"')), 'it counts the column that identifies each row');
    await assert.rejects(open('https://gis.city.gov/arcgis/rest/services/closed/FeatureServer/0'), /answered 499/);
    await assert.rejects(open('https://www.city.gov/police/crime-statistics'), /not the link of a data set/);
  } finally { globalThis.fetch = real; }
});

test('the table of each Monday: the numbers agree with each other, and the page says how many places it reads', () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8'), places = JSON.parse(read('../docs/places.json')), watch = JSON.parse(read('../docs/watch.json'));
  assert.ok(watch.cells.length > 30);
  for (const c of watch.cells) {
    assert.ok(places.find((p) => p.place === c.place)?.crimes[c.crime], `${c.place} ${c.crime}`);
    if (c.usual !== null) assert.ok(Math.abs(c.usual - (c.now / c.last - 1)) < 1e-4);
    if (c.fair !== null) assert.ok(Math.abs(c.fair - (c.now / c.then - 1)) < 1e-4 && c.then <= c.last, `${c.place} ${c.crime}`);
    assert.ok(c.to <= c.asOf && c.asOf <= plusDays(watch.read, 1));
  }
  const text = `${places.length} places, in ${new Set(places.map((p) => p.state)).size - 1} states and Washington, D.C.`;
  assert.ok(places.some((p) => p.state === 'District of Columbia'));
  for (const path of ['../docs/index.html', '../README.md']) assert.ok(read(path).replace(/\s+/g, ' ').includes(text), `${path} should say ${text}`);
  const last = rows('../results/readings.csv').filter((r) => r.read === watch.read);
  assert.deepEqual(last.map((r) => [r.place, r.crime, +r.this_year, +r.last_year, +r.last_year_then]), watch.cells.map((c) => [c.place, c.crime, c.now, c.last, c.then]));
});

test('what the README says about December 26, 2026', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8'), all = rows('../results/readings.csv').filter((r) => r.read === '2026-12-26' && r.this_year >= 50 && r.last_year >= 50);
  for (const crime of ['rape', 'fraud', 'robbery']) {
    const some = all.filter((r) => r.crime === crime), gap = (100 * some.reduce((s, r) => s + (r.same_age - r.usual), 0)) / some.length, turned = some.filter((r) => r.usual < 0 && r.same_age > 0).length;
    assert.ok(readme.includes(`| ${crime[0].toUpperCase() + crime.slice(1)} | ${some.length} | ${gap.toFixed(1)} | ${turned} |`), `${crime}: ${some.length}, ${gap.toFixed(1)}, ${turned}`);
  }
});

test('what the README and the page say about June', () => {
  const june = rows('../results/first-half-2026-by-month.csv').filter((r) => r.month === '2026-06'), change = (some) => 100 * (some.reduce((s, r) => s + +r.this_year, 0) / some.reduce((s, r) => s + +r.last_year, 0) - 1);
  const [july, now] = [june.filter((r) => r.as_of === '2026-07-10'), june.filter((r) => r.as_of > '2026-07-10')].map((some) => `${Math.abs(change(some)).toFixed(1)}%`);
  for (const path of ['../README.md', '../docs/index.html']) { const text = readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\s+/g, ' '); assert.ok(text.includes(`down ${july}`) && text.includes(`down ${now}`), `${path}: ${july}, ${now}`); }
});

test('what the README says about the first half of 2026', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8'), all = rows('../results/first-half-2026.csv');
  const signed = (x) => `${+(100 * x).toFixed(1) > 0 ? '+' : ''}${(100 * x).toFixed(1)}%`, page = readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8');
  for (const portal of ['Socrata', 'ArcGIS']) for (const crime of ['rape', 'fraud', 'robbery']) {
    const [july, now] = ['2026-07-10', '2026-12-25'].map((day) => { const some = all.filter((r) => r.portal === portal && r.crime === crime && r.as_of === day), sum = (key) => some.reduce((s, r) => s + +r[key], 0); return { places: some.length, usual: sum('this_year') / sum('last_year') - 1, fair: sum('this_year') / sum('last_year_then') - 1 }; });
    const line = `| ${crime[0].toUpperCase() + crime.slice(1)} | ${july.places} | ${[july.usual, now.usual, july.fair, now.fair].map(signed).join(' | ')} |`;
    assert.ok(readme.includes(line), line);
    if (crime !== 'rape') continue;
    if (portal === 'ArcGIS') {
      const minus = (x) => signed(x).replace('-', '−');
      for (const part of [`In the ${july.places} of them`, `said ${minus(july.usual)} on July 10 and it says ${minus(now.usual)} now`, `said ${minus(july.fair)} that day, and it still says ${minus(now.fair)}`]) assert.ok(page.includes(part), part);
      continue;
    }
    const size = (x) => signed(Math.abs(x)).slice(1);
    for (const text of [readme.replace(/\s+/g, ' '), page]) for (const part of [`fallen ${size(july.usual)}`, `now says ${signed(now.usual)}`, `up ${size(july.fair)} in July`, `up ${size(now.fair)} today`]) assert.ok(text.replace('now it says', 'now says').includes(part), part);
  }
});
