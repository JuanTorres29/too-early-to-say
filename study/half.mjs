// The first half of 2026 against that of 2025, read again every week from July 10: the usual way and at the same age.
// It asks the places of docs/places.json, adds them up, and writes results/first-half-2026.csv and docs/half.json. The places on
// Socrata came first, and the page draws those. The ones on ArcGIS were read later, to see if the same happened in places nobody had tried.
import { readFileSync, writeFileSync } from 'node:fs';
import { change, check, open, periods, plusDays, span } from '../docs/early.js';
import { patient } from './patient.mjs';

const file = (path) => new URL(`../${path}`, import.meta.url);
const PLACES = JSON.parse(readFileSync(file('docs/places.json'), 'utf8')), CRIMES = ['rape', 'fraud', 'robbery'];
const DAYS = Array.from({ length: 25 }, (_, n) => plusDays('2026-07-10', 7 * n)), rows = [];
const round = (x) => +(100 * x).toFixed(2), portal = (p) => (p.links[0].includes('arcgis') ? 'ArcGIS' : 'Socrata');

for (const p of PLACES) {
  const data = await patient(() => open(p.links.join(' '))), s = await patient(() => span(data, p.happened, p.reported));
  for (const [crime, { words }] of Object.entries(p.crimes)) {
    const lists = await patient(() => periods(data, { ...p, words: words.split(', '), from: '2026-01-01', to: '2026-06-30', years: p.years ?? 3 }));
    for (const day of DAYS) {
      const next = plusDays(day, 1), c = check(lists, next < s.reading ? next : s.reading, plusDays(s.first, 30), '2026-01-01');      // New York ends in September
      rows.push([day, p.place, portal(p), crime, c.now, c.last, c.lastThen]);
    }
    console.log(p.place, crime, rows.at(-DAYS.length).slice(4).join(' '), '->', rows.at(-1).slice(4).join(' '));
  }
}
writeFileSync(file('results/first-half-2026.csv'), `${[['as_of', 'place', 'portal', 'crime', 'this_year', 'last_year', 'last_year_then'], ...rows].map((r) => r.join(',')).join('\n')}\n`);

const total = (which, crime) => {
  const some = rows.filter((r) => r[2] === which && r[3] === crime), sum = (day, n) => some.filter((r) => r[0] === day).reduce((t, r) => t + r[n], 0);
  const all = { places: new Set(some.map((r) => r[1])).size, counts: [DAYS[0], DAYS.at(-1)].map((day) => [4, 5, 6].map((n) => sum(day, n))),
    usual: DAYS.map((day) => round(change(sum(day, 4), sum(day, 5)))), fair: DAYS.map((day) => round(change(sum(day, 4), sum(day, 6)))) };
  console.log(which, crime, all.places, 'places. Usual', all.usual[0], '->', all.usual.at(-1), 'Same age', all.fair[0], '->', all.fair.at(-1));
  return all;
};
for (const crime of CRIMES) total('ArcGIS', crime);
writeFileSync(file('docs/half.json'), `${JSON.stringify({ days: DAYS, crimes: Object.fromEntries(CRIMES.map((crime) => [crime, total('Socrata', crime)])) })}
`);
