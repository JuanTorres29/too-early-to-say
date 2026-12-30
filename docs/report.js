// The words for a report that the police print: what can be published, what to ask them, and what to think of a change
// when nobody kept the report of a year earlier.
import { FEW, change, plusYears } from './early.js';

export const MONTHS = 'January February March April May June July August September October November December'.split(' ');
export const long = (d, year = true) => `${MONTHS[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}${year ? `, ${d.slice(0, 4)}` : ''}`;
export const month = (d) => `${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
export const count = (n) => n.toLocaleString('en-US');
export const size = (x) => { const p = Math.abs(100 * x); return p >= 9.95 ? p.toFixed(0) : p.toFixed(1); };
export const upper = (s) => s[0].toUpperCase() + s.slice(1);
export const THEM = { rape: 'rapes', robbery: 'robberies', 'aggravated assault': 'aggravated assaults', murder: 'murders', burglary: 'burglaries', larceny: 'larcenies', 'car theft': 'car thefts', violent: 'violent crimes', property: 'property crimes', total: 'crimes' };

/** How far chance alone can move the change between two counts, either way. */
export const luck = (now, then) => 1.96 * Math.sqrt(1 / now + 1 / then);

/** The same in words, and whether this change is inside of it. If it rounds to nothing, there is no rise or drop to talk about. */
export function byChance(far, x) {
  const n = Math.round(100 * far), points = n < 1 ? 'less than a point' : n === 1 ? 'up to a point' : `up to ${n} points`;
  return `With counts of this size, chance alone moves the change by ${points} either way${Math.abs(x) >= 0.005 && Math.abs(x) < far ? `, so this ${x > 0 ? 'rise' : 'drop'} could be chance` : ''}.`;
}

// Who printed the numbers: the department, the national survey with what the department sent, or the Crime Index.
const PAPERS = {
  own: { name: 'Their report', then: 'in their report from a year earlier', now: 'The new report' },
  survey: { name: 'The national survey', then: 'in the national survey from a year earlier', now: 'The new survey' },
  index: { name: 'The Crime Index', then: 'in the Crime Index from a year earlier', now: 'The new one' },
};
const paper = (r) => PAPERS[r.by ?? 'own'];

const way = (x, up, down, same, flat = 0.0005) => (Math.abs(x) < flat ? same : x > 0 ? up : down);
const one = (what) => what.replace(/ies$/, 'y').replace(/s$/, '');
const counted = ({ who, what, to, now }) => `${upper(who)} had counted ${count(now)} ${now === 1 ? one(what) : what} in ${to.slice(0, 4)} by ${long(to, false)}`;

/** The count and nothing else. */
export const alone = (r) => `${counted(r)}.`;

/** Both counts, without a percentage: for a handful of cases. */
export const both = (r) => `${counted(r)}. ${paper(r).name} has ${count(r.last)} for the same dates of ${r.to.slice(0, 4) - 1}${r.then != null && Math.round(r.then) !== r.last ? `, and a year earlier it had ${r.about ? 'about ' : ''}${count(Math.round(r.then))}` : ''}.`;

/** The change as the report has it. */
export const asPrinted = (r) => { const a = change(r.now, r.last); return `${counted(r)}, ${way(a, `${size(a)}% more than`, `${size(a)}% fewer than`, 'the same as')} the ${count(r.last)} of the same dates of ${r.to.slice(0, 4) - 1}.`; };

/** With the report of a year earlier at hand. `about` is for a count that falls between the reports of two days, and `by` says who printed it. */
export function beside(r) {
  const a = change(r.now, r.last), b = change(r.now, r.then), by = paper(r), its = `its number for ${r.to.slice(0, 4) - 1}`;
  if (Math.abs(a - b) < 0.01) return asPrinted(r);
  const much = r.about ? `about ${Math.round(Math.abs(100 * b))}%` : `${size(b)}%`, old = r.about ? '' : `the ${count(Math.round(r.then))} `;
  return `${counted(r)}, ${way(b, `${much} more than`, `${much} fewer than`, r.about ? 'about as many as' : 'as many as', r.about ? 0.005 : 0.0005)} ${old}${by.then}.`
    + ` ${by.now} shows ${way(a, `a rise of ${size(a)}%`, `a drop of ${size(a)}%`, 'no change')} because ${r.last > r.then ? `${its} now includes cases that were added later` : `some cases are no longer in ${its}`}.`;
}

const few = (n) => ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][n - 1] ?? n;

/** With no report of the same day a year earlier, the one of some days later. If it had fewer cases with more days, the question can have its count, and nobody has to trust an estimate. */
export function later({ through, before, crimes }, crime) {
  const same = plusYears(through, -1), found = before.find(([day, , counts]) => day > same && counts[crime] < crimes[crime][1]);
  return found ? { day: found[0], count: found[2][crime], more: Math.round((Date.parse(found[0]) - Date.parse(same)) / 864e5) } : null;
}

/** What to ask the department before the story runs. `old` is that later report. */
export function question({ what, to, last, then = null, about = false, by = 'own', old = null }) {
  const day = plusYears(to, -1), dates = `January 1 to ${long(day)}`, changed = `did you change ${what === THEM.total ? 'which crimes you count' : `what you count as ${what}`}`;
  if (then === null) return `Could you send me the crime report that you published around ${long(day)}? If nobody kept it, how many ${what} did you have that day for ${dates}? I need the count as it stood then, because more cases of those dates have come in since. And ${changed} in between?`;
  const both = by === 'own' ? `Your report of ${long(to)} has ${count(last)} ${what} for ${dates}. The one ${old ? `of ${long(old.day)}, with ${few(old.more)} more day${old.more > 1 ? 's' : ''}, had` : 'that you published a year earlier had'}`
    : `In the ${by === 'survey' ? `national survey of police chiefs of ${long(to)}` : `Crime Index of ${month(to)}`}, your department has ${count(last)} ${what} for ${dates}. In the one of a year earlier it had`;
  return `${both} ${old ? count(old.count) : `${about ? 'about ' : ''}${count(Math.round(then))}`}. ${last > then ? 'Are the others cases that were reported later' : 'Were those cases removed'}, or ${changed}? And how does ${to.slice(0, 4)} look beside that count?`;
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
  return { verdict: times >= grew.length / 10 && times ? 'early' : mean < 0.01 ? 'print' : usual < 0 ? 'less' : 'more', usual, fair, small, mean, needed, times, of: grew.length, up: grew.filter((g) => g > 0).length };
}

/** The dates that a national survey may cover, in words: the ones where a day of the year falls. */
export const part = (to) => ['January to March', 'January to June', 'January to September', 'the whole year'][Math.ceil(to.slice(5, 7) / 3) - 1];

/** What old counts say of a change like this one, when nobody has the one of a year earlier. They come from the national survey, for some of the year, or from the reports of some departments. */
export function past({ verdict, times, of, mean, up }, { what, departments, dates = null }) {
  const usual = mean < 0.0005 ? 'nothing' : `${size(mean)}%`, more = 'Last year’s count has had twelve more months to fill up.', they = dates ? `${departments} large departments` : `old reports of ${departments} departments`;
  const sent = dates ? `In what ${they} had sent to the national survey of police chiefs for ${dates}` : `In ${they}`;
  return {
    early: `${more} We put ${dates ? `what ${they} had sent to the national survey of police chiefs for ${dates} beside what they sent` : `${they} beside the ones of`} a year later: in ${times} of ${of} comparisons, the count of ${what} had grown enough to erase a drop like this one.`,
    less: `${more} ${sent}, the count of ${what} had grown ${usual} on average a year later, and ${times ? `in only ${times} of ${of} comparisons it had grown enough` : `in none of ${of} comparisons had it grown enough`} to erase a drop like this one.`,
    more: `${more} ${sent}, the count of ${what} had grown a year later in ${up} of ${of} comparisons, by ${usual} on average over all of them. Beside the count of a year earlier, the new one would probably look higher than it does in the report.`,
    print: `The count of ${what} hardly moves once it is printed. ${sent}, it had grown ${usual} on average a year later, in ${of} comparisons.`,
  }[verdict];
}

/** There is a count of a year earlier to stand beside. */
export const kept = (counts) => counts?.[2] !== undefined && counts[2] !== null;

/** In the first half of a year there are two for each source, the new year and the one that ended. The new one goes first once it has two months and enough cases. */
export function first(years, crime) {
  const ready = years.filter((p) => p.through.slice(5, 7) > '02' && kept(p.crimes[crime]));
  return ready.find((p) => Math.min(...p.crimes[crime].slice(0, 3)) >= FEW) ?? ready[0] ?? years[0];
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

/** The dates of a national survey, which always begin in January. */
export const period = (d) => `${{ '03': 'January to March ', '06': 'January to June ', '09': 'January to September ' }[d.slice(5, 7)] ?? ''}${d.slice(0, 4)}`;

/** What the last national survey says of rapes: as published, and in the departments that counted the same thing in the one of a year before. */
export function national({ through, whole, crimes }) {
  const [, all, before] = whole.rape, [many, now, last, then] = crimes.rape, a = change(now, last), b = change(now, then), flat = Math.abs(b) < luck(now, then);
  const [, held, was, had] = crimes.robbery, c = change(held, was), d = change(held, had), turn = (x) => way(x, `up ${size(x)}%`, `down ${size(x)}%`, 'the same');
  return `The survey of ${period(through)} has rapes ${turn(change(all, before))}. In the ${many} departments that counted the same thing both times they are ${turn(a)} as published, and ${turn(b)} beside the counts that the same departments had sent a year before.`
    + (a < 0 && b >= 0 ? ` The drop is not there${flat ? ', and a rise that small could be chance' : ''}.` : a < 0 && b - a >= 0.01 ? ` Part of the drop is only that last year has had more time to fill up${flat ? ', and the rest could be chance' : ''}.` : '')
    + (Math.abs(c - d) >= 0.01 ? '' : turn(c) === turn(d) ? ` Robberies are ${turn(c)} both ways.` : ` With robberies the two ways give almost the same: ${turn(c)} and ${turn(d)}.`);
}
