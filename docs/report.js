// The words for a report that the police print: what can be published, what to ask them, and what to think of a change
// when nobody kept the report of a year ago.
import { FEW, change, plusYears } from './early.js';

export const MONTHS = 'January February March April May June July August September October November December'.split(' ');
export const long = (d, year = true) => `${MONTHS[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}${year ? `, ${d.slice(0, 4)}` : ''}`;
export const count = (n) => n.toLocaleString('en-US');
export const size = (x) => { const p = Math.abs(100 * x); return p >= 9.95 ? p.toFixed(0) : p.toFixed(1); };
export const upper = (s) => s[0].toUpperCase() + s.slice(1);
export const THEM = { rape: 'rapes', robbery: 'robberies', 'aggravated assault': 'aggravated assaults', murder: 'murders', burglary: 'burglaries', larceny: 'larcenies', 'car theft': 'car thefts', violent: 'violent crimes', property: 'property crimes', total: 'crimes' };

/** How far chance alone can move the change between two counts, either way. */
export const luck = (now, then) => 1.96 * Math.sqrt(1 / now + 1 / then);

/** The same in words, and whether this change is inside of it. */
export function byChance(far, x) {
  const n = Math.round(100 * far), points = n < 1 ? 'less than a point' : n === 1 ? 'up to a point' : `up to ${n} points`;
  return `With counts of this size, chance alone moves the change by ${points} either way${x && Math.abs(x) < far ? `, so this ${x > 0 ? 'rise' : 'drop'} could be chance` : ''}.`;
}

const way = (x, up, down, same, flat = 0.0005) => (Math.abs(x) < flat ? same : x > 0 ? up : down);
const one = (what) => what.replace(/ies$/, 'y').replace(/s$/, '');
const counted = ({ who, what, to, now }) => `${upper(who)} had counted ${count(now)} ${now === 1 ? one(what) : what} in ${to.slice(0, 4)} by ${long(to, false)}`;

/** The count and nothing else. */
export const alone = (r) => `${counted(r)}.`;

/** Both counts, without a percentage: for a handful of cases. */
export const both = (r) => `${counted(r)}. Their report has ${count(r.last)} for the same dates of ${r.to.slice(0, 4) - 1}${r.then != null && Math.round(r.then) !== r.last ? `, and a year ago it had ${r.about ? 'about ' : ''}${count(Math.round(r.then))}` : ''}.`;

/** The change as the report has it. */
export const asPrinted = (r) => { const a = change(r.now, r.last); return `${counted(r)}, ${way(a, `${size(a)}% more than`, `${size(a)}% fewer than`, 'the same as')} the ${count(r.last)} of the same dates of ${r.to.slice(0, 4) - 1}.`; };

/** With the report of a year ago at hand. `about` is for a count that falls between the reports of two days. */
export function beside(r) {
  const a = change(r.now, r.last), b = change(r.now, r.then), before = r.to.slice(0, 4) - 1, near = r.about ? 'about ' : '';
  if (Math.abs(a - b) < 0.01) return asPrinted(r);
  const much = r.about ? `about ${Math.round(Math.abs(100 * b))}%` : `${size(b)}%`;
  return `${alone(r)} Their report ${way(a, `calls that a rise of ${size(a)}%`, `calls that a drop of ${size(a)}%`, 'shows no change')}, but the ${before} count in it has ${r.last > r.then ? 'grown' : 'gone down'} since they first printed it. A year ago their report had ${near}${count(Math.round(r.then))} for the same dates, and from that number ${r.what} are ${way(b, `up ${much}`, `down ${much}`, `${near}the same`, r.about ? 0.005 : 0.0005)}.`;
}

/** What to ask the department before the story runs. */
export function question({ what, to, last, then = null, about = false }) {
  const day = plusYears(to, -1), dates = `January 1 to ${long(day)}`, changed = `did you change ${what === THEM.total ? 'which crimes you count' : `what you count as ${what}`}`;
  if (then === null) return `Could you send me the crime report that you published around ${long(day)}? If nobody kept it, how many ${what} did you have that day for ${dates}? I need the count as it stood then, because more cases of those dates have come in since. And ${changed} in between?`;
  return `Your report of ${long(to)} has ${count(last)} ${what} for ${dates}. The one that you published a year ago had ${about ? 'about ' : ''}${count(Math.round(then))}. ${last > then ? 'Are the others cases that were reported later' : 'Were those cases removed'}, or ${changed}? And how does this year look beside the count of a year ago?`;
}

/**
 * The numbers of any report, typed by hand. `grew` is how much the count of last year had grown when the same police printed
 * it again a year later, one for each of the old reports. A drop is gone if last year's count grew by `needed` or more.
 * `small` is a change that can be chance.
 */
export function typed({ now, last, then = null }, grew) {
  const usual = change(now, last), fair = then === null ? NaN : change(now, then), small = Math.abs(then === null ? usual : fair) < luck(now, then ?? last);
  if (Math.min(now, last, then ?? last) < FEW) return { verdict: 'few', usual, fair, small };
  if (then !== null) return { verdict: Math.abs(usual - fair) < 0.01 ? 'agree' : 'differ', usual, fair, small };
  const mean = grew.reduce((s, g) => s + g, 0) / grew.length, needed = last / now - 1, times = usual < 0 ? grew.filter((g) => g >= needed).length : 0;
  return { verdict: times >= grew.length / 10 && times ? 'early' : mean < 0.01 ? 'print' : usual < 0 ? 'less' : 'more', usual, fair, small, mean, needed, times, of: grew.length };
}

const CLOSE = 'Too close to call';

/** In one line, what the two changes say together. */
export const headline = (usual, fair, small = false) => (usual < 0 && fair >= 0 ? 'It did not fall' : usual >= 0 && fair < 0 ? 'It did not rise' : small ? CLOSE
  : usual < 0 ? (fair > usual ? 'It fell by less' : 'It fell by more') : fair > usual ? 'It rose by more' : 'It rose by less');

/** What goes on top of the answer. */
export const title = ({ verdict, usual, fair, small }) => ({
  few: 'Too few cases for a percentage',
  early: 'Too early to say',
  less: small ? 'Too early to say' : 'It fell, but probably by less',
  more: small ? CLOSE : 'It rose, and probably by more',
  differ: headline(usual, fair, small),
  agree: small ? CLOSE : 'Good to print',
  print: small ? CLOSE : 'Good to print',
}[verdict]);
