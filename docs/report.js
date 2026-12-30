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

/** The same in words, and whether this change is inside of it. If it rounds to nothing, there is no rise or drop to talk about. `printed` is the change of the new report, when it is another one. */
export function byChance(far, x, printed = null) {
  const n = Math.round(100 * far), points = n < 1 ? 'less than a point' : n === 1 ? 'up to a point' : `up to ${n} points`, it = (y) => (y > 0 ? 'rise' : 'drop');
  const could = (y, reach) => Math.abs(y) >= 0.005 && Math.abs(y) < reach, this_ = could(x, far), that = printed !== null && could(printed.x, printed.far) ? `the ${it(printed.x)} of ${size(printed.x)}%` : '';
  return `With counts of this size, chance alone moves the change by ${points} either way${this_ ? `, so this ${it(x)} could be chance${that && `, and so could ${that}`}` : that && `, so even ${that} could be chance`}.`;
}

// Who printed the numbers: the department, the national survey with what the department sent, or the Crime Index.
const PAPERS = {
  own: { name: 'Their report', then: 'in their report from a year earlier', now: 'The new report', a: 'report' },
  survey: { name: 'The national survey', then: 'in the national survey from a year earlier', now: 'The new survey', a: 'survey' },
  index: { name: 'The Crime Index', then: 'in the Crime Index from a year earlier', now: 'The new one', a: 'release' },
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
    + ` ${by.now} shows ${way(a, `a rise of ${size(a)}%`, `a drop of ${size(a)}%`, 'no change')} because ${its} has ${r.last > r.then ? 'grown' : 'gone down'} since then.`;
}

const tell = (x, how = size) => way(x, `up ${how(x)}%`, `down ${how(x)}%`, 'the same as the year before');
/** What a change is now, after having said what it was. */
const turned = (said, now, how = size) => (said * now <= 0 || Math.abs(now) < 0.0005 ? `they were ${tell(now, how)}` : how(said) === how(now) ? 'they still are' : `that ${now > 0 ? 'rise' : 'drop'} is ${how(now)}%`);

/**
 * How the change of a year ago ended: what was published then, and the same change with the count that last year has now. `ago` is the
 * year before last as the same source had it a year ago. It had already had twelve more months to fill up, so it is the one to compare with.
 * `too` is whether the change of this year depends on which count of last year it is compared with.
 */
export function ended({ what, to, last, then, ago, by = 'own', too = true }) {
  const said = change(then, ago), now = change(last, ago), { name } = PAPERS[by];
  const lead = !too || Math.abs(now - said) < 0.01 ? 'A year ago ' : now > said ? 'It happened a year ago too: ' : 'The change of a year ago moved too: ';
  return `${lead}${name[0].toLowerCase()}${name.slice(1)} had ${what} ${tell(said)} for the same dates of ${to.slice(0, 4) - 1}, and with the count that it has now, ${turned(said, now)}.`;
}

const words = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'], few = (n) => (n < 10 ? words[n - 1] : n);

/**
 * Counts of last year that jumped from one time to the next: late cases do not explain them, so there is no change to print.
 * `whole` is what the department had for all of that year. If a part of the year has more, the number cannot be right.
 */
export function leap(some) {
  const [{ to, last, whole = null }] = some, year = to.slice(0, 4) - 1, { a } = paper(some[0]);
  const each = some.map((r, k) => (k ? `the one of ${r.what} was ${count(r.then)} and it is ${count(r.last)}` : `The ${year} count of ${r.what} was ${count(r.then)} in the ${a} of a year earlier and it is ${count(r.last)} in this ${a}`));
  return `${each.length > 1 ? `${each.slice(0, -1).join(', ')}, and ${each.at(-1)}` : each[0]}. ${some.length > 1 ? 'They moved' : 'That is'} too far for late cases: the department counts something else, one of the two has only a part, or it is a mistake.`
    + (some.length === 1 && whole !== null && last > whole ? ` The ${a} of the whole year had ${count(whole)}, fewer in twelve months than this one has in ${words[to.slice(5, 7) - 1]}.` : '');
}

/** With no report of the same day a year earlier, the one of some days later. If it had fewer cases with more days, the question can have its count, and nobody has to trust an estimate. */
export function later({ through, before, crimes }, crime) {
  const same = plusYears(through, -1), found = before.find(([day, , counts]) => day > same && counts[crime] < crimes[crime][1]);
  return found ? { day: found[0], count: found[2][crime], more: Math.round((Date.parse(found[0]) - Date.parse(same)) / 864e5) } : null;
}

/** What to ask the department before the story runs. `old` is that later report, and `leapt` is for a count that jumped. */
export function question({ what, to, last, then = null, about = false, by = 'own', old = null, leapt = false, whole = null }) {
  const day = plusYears(to, -1), dates = `January 1 to ${long(day)}`, changed = `did you change ${what === THEM.total ? 'which crimes you count' : `what you count as ${what}`}`;
  if (then === null) return `Could you send me the crime report that you published around ${long(day)}? If nobody kept it, how many ${what} did you have that day for ${dates}? I need the count as it stood then, because more cases of those dates have come in since. And ${changed} in between?`;
  const both = by === 'own' ? `Your report of ${long(to)} has ${count(last)} ${what} for ${dates}. The one ${old ? `of ${long(old.day)}, with ${few(old.more)} more day${old.more > 1 ? 's' : ''}, had` : 'that you published a year earlier had'}`
    : `In the ${by === 'survey' ? `national survey of police chiefs of ${long(to)}` : `Crime Index of ${month(to)}`}, your department has ${count(last)} ${what} for ${dates}. In the one of a year earlier it had`;
  if (leapt) return `${both} ${count(then)}${whole === null ? '' : `, and in the one for all of ${day.slice(0, 4)} it had ${count(whole)}`}. Is the ${count(last)} a mistake, or ${changed}? If you changed it, how many were there in each of the two years, counted the same way?`;
  return `${both} ${old ? count(old.count) : `${about ? 'about ' : ''}${count(Math.round(then))}`}. Why did that count ${last > then ? 'grow: late reports' : 'go down: corrections'}, cases that changed category, or a new way of counting? And how does ${to.slice(0, 4)} compare with the first count?`;
}

/** What to do with what they answer. */
export const ANSWERS = 'If cases came in late or changed category, this year’s count will move too, and the change from the first count is the one to print. If they count another way now, neither change can be printed until they give both years counted the same way.';

/**
 * Of the drops that the departments show in one crime, which ones are still there beside last year's first count. `each` has
 * what there is of every department, one for each source, in the order in which the page picks them. The cases that have to be
 * enough are those of last year: a small count of this one is what a drop looks like. A department that prints last year as it
 * stood then is left out, because its change is the one to print.
 */
export function drops(each, crime) {
  const seen = each.map((some) => some.find((p) => !p.keeps && kept(p.crimes[crime]) && Math.min(p.crimes[crime][1], p.crimes[crime][2]) >= FEW)).filter(Boolean)
    .map((p) => { const [now, last, then] = p.crimes[crime]; return { p, now, last, then, usual: change(now, last), fair: change(now, then) }; });
  const down = seen.filter((r) => r.usual < 0), up = seen.filter((r) => r.usual > 0);
  return { seen, down, gone: gone(down), half: down.filter((r) => r.fair < 0 && r.fair > r.usual / 2), up, more: up.filter((r) => r.fair > r.usual) };
}

/** Of the drops of 5% or more that were published a year ago in one crime, which ones are at least a third smaller now, and which ones are gone. */
export function faded(each, crime) {
  const seen = each.map((some) => some.find((p) => !p.keeps && p.ago?.[crime])).filter(Boolean).map((p) => { const [, last, then] = p.crimes[crime]; return { p, said: change(then, p.ago[crime]), now: change(last, p.ago[crime]) }; });
  const down = seen.filter((r) => r.said <= -0.05);
  return { seen, down, smaller: down.filter((r) => r.now >= (2 / 3) * r.said), gone: down.filter((r) => r.now >= 0) };
}

/** The same in words: a warning about this year is worth what it would have been worth a year ago. */
export function lastYear(rape, robbery) {
  const many = (n) => (n ? count(n) : 'none');
  return `We know how the drops of a year ago ended. Then, ${rape.down.length} departments had rapes down 5% or more. With the counts that they have now, ${many(rape.smaller.length)} of those drops are at least a third smaller${rape.gone.length ? `, and ${rape.gone.length} of them ${rape.gone.length === 1 ? 'is' : 'are'} gone` : ''}. In robberies, ${many(robbery.smaller.length)} of ${robbery.down.length} ${robbery.smaller.length > 1 ? 'are' : 'is'} at least a third smaller${robbery.gone.length ? `, and ${robbery.gone.length} ${robbery.gone.length === 1 ? 'is' : 'are'} gone` : robbery.smaller.length ? ', and none is gone' : ''}.`;
}

/** The drops of 5% or more, and which of any drops are not there beside the first count. */
export const far = (down) => down.filter((r) => r.usual <= -0.05), gone = (down) => down.filter((r) => r.fair >= 0);

/** What the drops of all the crimes say together: that most hold up, and which ones to check. */
export function holding(each) {
  const sum = (many) => each.reduce((s, t) => s + many(t), 0), [rape, robbery] = ['rape', 'robbery'].map((crime) => each.find((t) => t.crime === crime)), n = rape.gone.length, held = robbery.down.length - robbery.gone.length;
  const large = sum((t) => far(t.down).length), lost = sum((t) => gone(far(t.down)).length), ours = gone(far(rape.down)).length;
  return [`Most do. The departments here show ${count(large)} drops of 5% or more in ${words[each.length - 1]} crimes. Beside last year’s first count, the one that they had a year earlier, ${lost ? `${count(large - lost)} of them are still there. Of the ${lost} that are not, ${ours} ${ours === 1 ? 'is' : 'are'} in rapes.` : 'all of them are still there.'}`,
    `${ours > lost / 2 ? 'So rapes are the ones to check. ' : ''}In ${rape.down.length} departments with at least ${FEW} rapes last year, this year’s count is lower: ${n} of those drops ${n === 1 ? 'is' : 'are'} not there, and ${rape.half.length} more ${rape.half.length === 1 ? 'loses over half of its' : 'lose over half of their'} size. In robberies, ${held === robbery.down.length ? `all ${held}` : `${held} of ${robbery.down.length}`} drops are still there.`,
    `The same gap hides rises. In ${rape.more.length} of the ${rape.up.length} departments where rapes look higher, the rise is larger beside the first count.`];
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

/** The change of a month on the FBI's site from the same month of the year before. Its rates are of the places whose departments sent something that month. */
export const monthly = ([, now, , before]) => now / before - 1;

/** The change of the same month in the Crime Index, if it has it. */
export const indexed = (m) => (m.length > 5 ? m[5] / m[6] - 1 : undefined);

/** What the FBI's site says of rapes in its newest month, the one before, and five and ten months earlier, and how far it is from the Crime Index in old months and in the last one that both have. */
export function newest({ version, crimes }) {
  const all = crimes.rape.months, some = [1, 2, 6, 11].map((back) => all.at(-back)), changes = some.map(monthly), one = changes.every((x) => x < 0);
  const shared = all.filter((m) => m.length > 5), index = shared.at(-1), there = indexed(index), apart = (m) => 100 * Math.abs(monthly(m) - indexed(m)), old = shared.filter((m) => all.indexOf(m) < all.length - 12).map(apart);
  const says = some.map((m, k) => `${one && k ? '' : changes[k] < 0 ? 'down ' : 'up '}${Math.abs(100 * changes[k]).toFixed(0)}% in ${k && m[0].slice(0, 4) === some[k - 1][0].slice(0, 4) ? MONTHS[m[0].slice(5) - 1] : month(m[0])}`);
  return `On ${long(version)}, the FBI’s site had rapes ${says.slice(0, -1).join(', ')} and ${says.at(-1)}, beside the same month of the year before.`
    + (changes[0] < changes.at(-1) - 0.05 ? ' They did not fall faster every month. The newer the month, the more cases are missing: some departments have sent only a part of it, and some rapes are reported months later.' : '')
    + ` The Crime Index, which leaves out a department until its newest months are complete, has rapes ${way(there, `up ${size(there)}%`, `down ${size(there)}%`, 'the same')} in ${month(index[0])}. For the months of a year ago or more, the two are ${(old.reduce((s, x) => s + x, 0) / old.length).toFixed(0)} points apart, on average. For ${month(index[0])} they are ${apart(index).toFixed(0)}. Do not take a national trend from the newest months of that site, not even for robberies.`;
}

/** What the FBI's site says now of the first half of 2026. */
export const half2026 = ({ version, half }) => `On ${long(version)}, the same six months on its site were ${half.rape.at(-1)[1] < 0 ? 'down' : 'up'} ${size(half.rape.at(-1)[1])}% in rapes and ${half.robbery.at(-1)[1] < 0 ? 'down' : 'up'} ${size(half.robbery.at(-1)[1])}% in robberies.`;

/** The dates of a national survey, which always begin in January. */
export const period = (d) => `${{ '03': 'January to March ', '06': 'January to June ', '09': 'January to September ' }[d.slice(5, 7)] ?? ''}${d.slice(0, 4)}`;

/** What the last national survey says of rapes: as published, and in the departments that counted the same thing in the one of a year before. */
export function national({ through, whole, crimes }) {
  const [, all, before] = whole.rape, [many, now, last, then, grew = null] = crimes.rape, a = change(now, last), b = change(now, then), flat = Math.abs(b) < luck(now, then);
  const [, held, was, had] = crimes.robbery, c = change(held, was), d = change(held, had), turn = (x) => way(x, `up ${size(x)}%`, `down ${size(x)}%`, 'the same');
  return `The survey of ${period(through)} has rapes ${turn(change(all, before))}. In the ${many} departments that counted the same thing both times they are ${turn(a)} as published, and ${turn(b)} beside the counts that the same departments had sent a year before.`
    + (a < 0 && b >= 0 ? ` The drop is not there${flat ? ', and a rise that small could be chance' : ''}.` : a < 0 && b - a >= 0.01 ? ` Part of the drop is only that last year has had more time to fill up${flat ? ', and the rest could be chance' : ''}.` : '')
    + (grew === null ? '' : ` The count of last year had grown in ${grew} of the ${many}.`)
    + (Math.abs(c - d) >= 0.01 ? '' : turn(c) === turn(d) ? ` Robberies are ${turn(c)} both ways.` : ` With robberies the two ways give almost the same: ${turn(c)} and ${turn(d)}.`);
}

/** How the survey of a year before ended, in the same departments. */
export function nationalEnded({ through, crimes }) {
  const [rape, robbery] = ['rape', 'robbery'].map((crime) => { const [, , last, then, , ago] = crimes[crime]; return [change(then, ago), change(last, ago)]; });
  const exact = (x) => Math.abs(100 * x).toFixed(1);
  return `The survey of a year before shows how that ends. In these same departments it had rapes ${tell(rape[0], exact)} for ${period(`${through.slice(0, 4) - 1}${through.slice(4)}`)}, and with the counts that they have sent since then, ${turned(...rape, exact)}. Robberies were ${tell(robbery[0], exact)}, and now ${turned(...robbery, exact)}.`;
}
