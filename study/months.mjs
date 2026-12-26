// Rapes month by month, January to June of 2026 against 2025, as the usual comparison read them on July 10 and as it reads them now.
// It asks the places of docs/places.json that are on Socrata and writes results/first-half-2026-by-month.csv.
import { readFileSync, writeFileSync } from 'node:fs';
import { before, change, open, periods, plusDays, span } from '../docs/early.js';
import { patient } from './patient.mjs';

const file = (path) => new URL(`../${path}`, import.meta.url), JULY = '2026-07-11', LAST = [31, 28, 31, 30, 31, 30];
const rows = [];
for (const p of JSON.parse(readFileSync(file('docs/places.json'), 'utf8')).filter((place) => place.crimes.rape && !place.links[0].includes('arcgis'))) {
  const data = await patient(() => open(p.links.join(' '))), s = await patient(() => span(data, p.happened, p.reported));
  for (const [n, last] of LAST.entries()) {
    const month = `2026-0${n + 1}`, [now, old] = await patient(() => periods(data, { ...p, words: p.crimes.rape.words.split(', '), from: `${month}-01`, to: `${month}-${last}`, years: 1 }));
    for (const reading of [JULY, s.reading]) rows.push([month, p.place, plusDays(reading, -1), before(now, reading), before(old, reading)]);
  }
  console.log(p.place);
}
rows.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
writeFileSync(file('results/first-half-2026-by-month.csv'), `${[['month', 'place', 'as_of', 'this_year', 'last_year'], ...rows].map((r) => r.join(',')).join('\n')}\n`);
for (const month of new Set(rows.map((r) => r[0]))) {
  const sum = (july, n) => rows.filter((r) => r[0] === month && (r[2] === '2026-07-10') === july).reduce((t, r) => t + r[n], 0);
  console.log(month, ...[true, false].map((july) => `${sum(july, 3)}/${sum(july, 4)} ${(100 * change(sum(july, 3), sum(july, 4))).toFixed(1)}%`));
}
