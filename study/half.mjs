// The first half of 2026 against that of 2025, read again every week from July 10: the usual way and at the same age.
// It asks the places of docs/places.json, adds them up, and writes results/first-half-2026.csv and docs/half.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { change, check, open, periods, plusDays, span } from '../docs/early.js';
import { patient } from './patient.mjs';

const file = (path) => new URL(`../${path}`, import.meta.url);
const PLACES = JSON.parse(readFileSync(file('docs/places.json'), 'utf8')), CRIMES = ['rape', 'fraud', 'robbery'];
const DAYS = Array.from({ length: 25 }, (_, n) => plusDays('2026-07-10', 7 * n)), rows = [];
const round = (x) => +(100 * x).toFixed(2);

for (const p of PLACES) {
  const data = await patient(() => open(p.links.join(' '))), s = await patient(() => span(data, p.happened, p.reported));
  for (const [crime, { words }] of Object.entries(p.crimes)) {
    const lists = await patient(() => periods(data, { ...p, words: words.split(', '), from: '2026-01-01', to: '2026-06-30', years: p.years ?? 3 }));
    for (const day of DAYS) {
      const next = plusDays(day, 1), c = check(lists, next < s.reading ? next : s.reading, plusDays(s.first, 30));      // New York ends in September
      rows.push([day, p.place, crime, c.now, c.last, c.lastThen]);
    }
    console.log(p.place, crime, rows.at(-DAYS.length).slice(3).join(' '), '->', rows.at(-1).slice(3).join(' '));
  }
}
writeFileSync(file('results/first-half-2026.csv'), `${[['as_of', 'place', 'crime', 'this_year', 'last_year', 'last_year_then'], ...rows].map((r) => r.join(',')).join('\n')}\n`);

const crimes = {};
for (const crime of CRIMES) {
  const some = rows.filter((r) => r[2] === crime), sum = (day, n) => some.filter((r) => r[0] === day).reduce((t, r) => t + r[n], 0);
  crimes[crime] = { places: new Set(some.map((r) => r[1])).size, counts: [DAYS[0], DAYS.at(-1)].map((day) => [3, 4, 5].map((n) => sum(day, n))),
    usual: DAYS.map((day) => round(change(sum(day, 3), sum(day, 4)))), fair: DAYS.map((day) => round(change(sum(day, 3), sum(day, 5)))) };
  console.log(crime, crimes[crime].places, 'places. Usual', crimes[crime].usual[0], '->', crimes[crime].usual.at(-1), 'Same age', crimes[crime].fair[0], '->', crimes[crime].fair.at(-1));
}
writeFileSync(file('docs/half.json'), `${JSON.stringify({ days: DAYS, crimes })}\n`);
