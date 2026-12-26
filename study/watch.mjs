// Reads the police data of every place in docs/places.json as they stand today, with the same code as the page.
// It writes docs/watch.json, which the page draws, and adds the reading to results/readings.csv.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { check, iso, open, periods, plusDays, span } from '../docs/early.js';

const file = (path) => new URL(`../${path}`, import.meta.url);
const PLACES = JSON.parse(readFileSync(file('docs/places.json'), 'utf8'));
const round = (x, digits = 4) => (Number.isFinite(x) ? +x.toFixed(digits) : null);
const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;
const today = iso(Date.now());

/** A portal sometimes fails once: it is asked three times. */
async function patient(ask) {
  for (let n = 1; ; n++) try { return await ask(); } catch (e) { if (n === 3) throw e; await new Promise((r) => setTimeout(r, 15000 * n)); }
}

const cells = [], silent = [];
for (const p of PLACES) {
  const found = [];
  try {
    const data = await patient(() => open(p.links.join(' ')));
    const s = await patient(() => span(data, p.happened, p.reported));
    const to = s.lastCase < s.reading ? s.lastCase : plusDays(s.reading, -1), from = `${to.slice(0, 4)}-01-01`;
    for (const [crime, { words }] of Object.entries(p.crimes)) {
      const lists = await patient(() => periods(data, { ...p, words: words.split(', '), from, to }));
      const c = check(lists, s.reading, plusDays(s.first, 30)), tried = c.past.filter((q) => !Number.isNaN(q.fair));
      const off = (key) => (tried.length > 1 ? mean(tried.map((q) => Math.abs(q[key] - q.now))) : NaN);
      found.push({ place: p.place, crime, to, asOf: plusDays(s.reading, -1), verdict: c.verdict, now: c.now, last: c.last, then: c.lastThen, usual: round(c.usual), fair: round(c.fair), chance: round(c.chance), arrived: round(c.arrived), off: round(off('read')), offFair: round(off('fair')) });
      console.log(p.place, crime, to, c.verdict, c.now, c.last, c.lastThen, 'usual', round(100 * c.usual, 1), 'same age', round(100 * c.fair, 1));
    }
    cells.push(...found);
  } catch (e) { silent.push(p.place); console.log(p.place, 'did not answer:', e.message); }
}
if (silent.length > PLACES.length / 3) throw new Error(`${silent.length} portals did not answer: the page keeps the reading it had`);
writeFileSync(file('docs/watch.json'), `${JSON.stringify({ read: today, silent, cells }, null, 1)}\n`);

const HEADER = 'read,place,crime,to,this_year,last_year,last_year_then,usual,same_age', path = file('results/readings.csv');
const before = existsSync(path) ? readFileSync(path, 'utf8').trim().split(/\r?\n/).slice(1).filter((line) => !line.startsWith(today)) : [];
writeFileSync(path, `${[HEADER, ...before, ...cells.map((c) => [today, c.place, c.crime, c.to, c.now, c.last, c.then, c.usual ?? '', c.fair ?? ''].join(','))].join('\n')}\n`);
