// The words for the report that the police print, and what is said of a change when nobody kept the report of a year earlier.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { SIX, THEM, alike, alone, answers, asPrinted, asTwo, beside, better, both, byChance, drops, ended, faded, far, first, gone, habitual, half2026, headline, holding, kept, lastYear, later, leap, linkOf, luck, month, national, nationalEnded, newest, part, past, period, question, readLink, title, together, tried, typed } from '../docs/report.js';

const [P, N, X, FBI, R] = ['printed', 'survey', 'index', 'fbi', 'record'].map((name) => JSON.parse(readFileSync(new URL(`../docs/${name}.json`, import.meta.url), 'utf8')));
const grew = (crime) => P.grew[crime].map((g) => g[2]);
const houston = { who: 'the Houston police', what: 'rapes', to: '2026-06-30', now: 397, last: 428, then: 384 };
const angeles = { who: 'the Los Angeles police', what: 'rapes', to: '2026-12-19', now: 1264, last: 1326, then: 1199.1, about: true };

test('what can be printed says what the police say, and what they had said a year before', () => {
  assert.equal(beside(houston), 'The Houston police had counted 397 rapes in 2026 by June 30, 3.4% more than the 384 they had counted at the same point a year earlier. The new report shows a 7.2% drop because the 2025 count has since grown to 428.');
  // A count that falls between two reports is about right, and so is its change.
  assert.equal(beside(angeles), 'The Los Angeles police had counted 1,264 rapes in 2026 by December 19, about 5% more than they had counted at the same point a year earlier. The new report shows a 4.7% drop because the 2025 count has since grown to 1,326.');
  assert.match(beside({ ...houston, now: 384, last: 400 }), /by June 30, as many as they had counted at the same point a year earlier\./);
  assert.match(beside({ ...angeles, now: 1200 }), /by December 19, about as many as they had counted at the same point a year earlier\./);
  assert.match(beside({ ...houston, last: 397 }), /The new report shows no change because the 2025 count has since grown to 397\.$/);
  assert.match(beside({ ...houston, last: 350 }), /3\.4% more than .* shows a 13% rise because the 2025 count has since fallen to 350\.$/);
  assert.match(beside({ ...houston, last: 432 }), /shows an 8\.1% drop because/);
  assert.match(beside({ ...houston, last: 446 }), /shows an 11% drop because/);
  assert.match(beside({ ...houston, last: 484 }), /shows an 18% drop because/);
  assert.match(beside({ ...houston, last: 2200 }), /shows an 82% drop because/);
  assert.match(beside({ ...houston, who: 'the Harris County sheriff' }), /than the 384 the sheriff had counted at the same point a year earlier\./);
});

test('when the count of last year did not move, the change goes as it was printed', () => {
  assert.equal(beside({ ...houston, now: 300, last: 400, then: 401 }), 'The Houston police had counted 300 rapes in 2026 by June 30, 25% fewer than the 400 for the same dates of 2025.');
  assert.equal(asPrinted({ ...houston, now: 440, last: 400 }), 'The Houston police had counted 440 rapes in 2026 by June 30, 10% more than the 400 for the same dates of 2025.');
  assert.match(asPrinted({ ...houston, now: 400, last: 400 }), /, the same as the 400 for the same dates of 2025\.$/);
  // When the first count is not the better one to compare with, it goes behind the change of the report.
  assert.equal(asTwo({ ...houston, what: 'robberies', now: 300, last: 400, then: 380 }), 'The Houston police had counted 300 robberies in 2026 by June 30, 25% fewer than the 400 for the same dates of 2025. The 2025 count was 380 a year earlier.');
  assert.match(asTwo(angeles), / The 2025 count was about 1,199 a year earlier\.$/);
});

test('a handful of cases gets both counts and no percentage', () => {
  const town = { who: 'the Springfield police', what: 'rapes', to: '2026-12-19', now: 22, last: 25, then: null };
  assert.equal(typed(town, grew('rape')).verdict, 'few');
  assert.equal(both(town), 'The Springfield police had counted 22 rapes in 2026 by December 19. Their report has 25 for the same dates of 2025.');
  assert.match(both({ ...town, then: 21 }), /2025, and a year earlier it had 21\.$/);
  assert.match(both({ ...town, then: 25 }), /25 for the same dates of 2025\.$/);
  assert.equal(typed({ now: 60, last: 70, then: 49 }, grew('rape')).verdict, 'few');
  assert.equal(typed({ now: 0, last: 70, then: null }, grew('rape')).verdict, 'few');
});

test('with the report of a year earlier, that one decides', () => {
  assert.equal(typed(houston, grew('rape')).verdict, 'differ');
  assert.equal(typed({ now: 300, last: 400, then: 401 }, grew('robbery')).verdict, 'agree');
  // If old numbers do not say that the first count is better, both are given.
  assert.deepEqual([typed(houston, [], 'neither').verdict, typed(houston, [], 'report').verdict, typed({ now: 300, last: 400, then: 401 }, [], 'neither').verdict], ['two', 'two', 'agree']);
  assert.deepEqual([title(typed({ now: 914, last: 1246, then: 1194 }, [], 'neither')), title(typed(houston, [], 'neither'))], ['Give both counts', 'Too close to call']);
  const say = (now, last, then) => headline(now / last - 1, now / then - 1);
  assert.deepEqual([say(397, 428, 384), say(90, 120, 100), say(90, 100, 120), say(120, 110, 100), say(110, 100, 105), say(110, 100, 120)],
    ['It did not fall', 'It fell by less', 'It fell by more', 'It rose by more', 'It rose by less', 'It did not rise']);
  assert.deepEqual([headline(-0.1, -0.02, true), headline(0.1, 0.02, true), headline(-0.1, 0.02, true)], ['Too close to call', 'Too close to call', 'It did not fall']);
  assert.ok(Math.abs(luck(1264, 1199.1) - 0.079) < 0.001, 'in Los Angeles, eight points');
});

test('without it, the old reports decide', () => {
  const rape = typed({ now: 1264, last: 1326 }, grew('rape'));                  // the drop that Los Angeles printed
  assert.equal(rape.verdict, 'early');
  assert.ok(rape.of >= 46);
  assert.equal(rape.times, P.grew.rape.filter(([, , g]) => 1264 / (1326 / (1 + g)) >= 1).length, 'the times that the drop would not have been one');
  assert.equal(typed({ now: 100, last: 130 }, grew('rape')).verdict, 'less');    // no old report grew that much
  assert.equal(typed({ now: 130, last: 100 }, grew('rape')).verdict, 'more');
  assert.equal(typed({ now: 900, last: 1000 }, grew('robbery')).verdict, 'print');
  assert.equal(typed({ now: 1000, last: 900 }, grew('robbery')).verdict, 'print');
  assert.equal(typed({ now: 999, last: 1000 }, grew('robbery')).verdict, 'early'); // a drop of a tenth of a point
  for (const crime of Object.keys(P.grew)) assert.ok(typed({ now: 100, last: 100 }, grew(crime)).verdict !== 'early', crime);
});

test('the drop of the report can be chance too', () => {
  assert.equal(byChance(0.182, 0.004, { x: -0.128, far: 0.176 }), 'With counts of this size, chance alone moves the change by up to 18 points either way, so even the drop of 13% could be chance.');
  assert.match(byChance(0.078, 0.054, { x: -0.047, far: 0.077 }), /, so this rise could be chance, and so could the drop of 4\.7%\.$/);
  assert.match(byChance(0.05, -0.12, { x: -0.18, far: 0.05 }), /by up to 5 points either way\.$/);
  assert.match(byChance(0.05, -0.02, null), /, so this drop could be chance\.$/);
});

test('a change that can be chance is not called a rise or a fall', () => {
  const says = (now, last, then, crime) => title(typed({ now, last, then }, grew(crime)));
  assert.deepEqual([says(410, 390, null, 'burglary'), says(100, 130, null, 'rape'), says(980, 1000, null, 'robbery'), says(980, 1000, 1001, 'robbery')],
    ['Too close to call', 'Too early to say', 'Too close to call', 'Too close to call']);
  assert.deepEqual([says(600, 500, null, 'rape'), says(300, 400, null, 'rape'), says(800, 1000, null, 'robbery'), says(800, 1000, 1001, 'robbery'), says(1264, 1326, null, 'rape'), says(397, 428, 384, 'rape'), says(20, 25, null, 'rape')],
    ['It rose, and probably by more', 'It fell, but probably by less', 'Good to print', 'Good to print', 'Too early to say', 'It did not fall', 'Too few cases for a percentage']);
  assert.equal(byChance(luck(1264, 1199.1), 1264 / 1199.1 - 1), 'With counts of this size, chance alone moves the change by up to 8 points either way, so this rise could be chance.');
  assert.match(byChance(0.09, -0.02), /by up to 9 points either way, so this drop could be chance\.$/);
  assert.match(byChance(0.09, -0.2), /either way\.$/);
  assert.match(byChance(0.09, 0), /either way\.$/);
  assert.match(byChance(0.012, 0.3), /by up to a point either way\.$/);
  assert.match(byChance(0.18, 0.004), /by up to 18 points either way\.$/);          // about the same: there is no rise to call chance
  assert.match(byChance(0.003, 0.3), /by less than a point either way\.$/);
});

test('what to ask the police', () => {
  assert.equal(question(houston), 'Your June 30, 2026, report has 428 rapes for January 1 to June 30, 2025. The one you published a year earlier had 384. Why did that count grow: late reports, cases that changed category, or a new way of counting? And how does 2026 compare with the first count?');
  assert.match(question({ ...houston, last: 350 }), /had 384\. Why did that count go down: corrections, cases that changed category, or a new way of counting\?/);
  assert.equal(question({ what: 'rapes', to: '2026-12-19', last: 25 }), 'Could you send me the crime report you published around December 19, 2025? If nobody kept it, how many rapes did you have that day for January 1 to December 19, 2025? I need the count as it stood then, because more cases from those dates have come in since. And did you change what you count as rapes in between?');
  assert.match(question({ what: 'crimes', to: '2026-12-19', last: 25 }), /And did you change which crimes you count in between\?$/);
  assert.match(question({ what: 'rapes', to: '2028-02-29', last: 25 }), /around February 28, 2027/);
});

test('with no report of the same day, the question has the count of a later one that had fewer cases', () => {
  const dallas = { through: '2026-12-28', crimes: { rape: [232, 266, 231.1, '2025-12-31'], robbery: [1674, 2014, 2002.4, '2025-12-31'] }, before: [['2025-12-31', 'https://', { rape: 233, robbery: 2019 }]] };
  assert.deepEqual(later(dallas, 'rape'), { day: '2025-12-31', count: 233, more: 3 });
  assert.equal(later(dallas, 'robbery'), null, 'three more days, and more cases: that says nothing');
  assert.equal(question({ what: 'rapes', to: '2026-12-28', last: 266, then: 231.1, about: true, old: later(dallas, 'rape') }), 'Your December 28, 2026, report has 266 rapes for January 1 to December 28, 2025. The December 31, 2025, report, with three more days, had 233. Why did that count grow: late reports, cases that changed category, or a new way of counting? And how does 2026 compare with the first count?');
  assert.match(question({ ...angeles, old: { day: '2025-12-20', count: 1210, more: 1 } }), /with one more day, had 1,210\. Why did that count grow/);
  assert.match(question(angeles), /The one you published a year earlier had about 1,199\./);
  const leap = { through: '2028-02-29', crimes: { rape: [30, 40, 31, '2027-03-07'] }, before: [['2027-03-07', 'https://', { rape: 33 }]] };
  assert.equal(later(leap, 'rape').more, 7);
  let exact = 0;
  for (const p of P.places) for (const [crime, counts] of Object.entries(p.crimes)) if (counts.length > 3) { const old = later(p, crime); if (old) { assert.ok(old.count < counts[1] && old.more > 0 && old.more < 40, `${p.name}, ${crime}`); exact++; } }
  assert.ok(exact > 10, `${exact}`);
});

test('every department of the page has words that make sense', () => {
  let said = 0;
  for (const [by, places] of [['own', P.places], ['survey', N.places], ['index', X.places]]) for (const p of places) for (const [crime, [now, last, then, ...from]] of Object.entries(p.crimes)) {
    if (then === undefined || then === null) continue;
    const r = { who: p.who ?? `the ${p.name} police`, what: p.calls?.[crime] ?? THEM[crime], to: p.through, now, last, then, about: by === 'own' && from.length > 0, by };
    const found = alike(R, { ...r, crime, habit: p.habit });
    for (const text of [...(Math.min(now, last, then) < 50 ? [both(r)] : [beside(r), asTwo(r)]), question(r), answers(r, found), p.habit === undefined ? '' : habitual({ ...r, habit: p.habit }), p.ago[crime] ? ended({ ...r, ago: p.ago[crime] }) : '']) assert.doesNotMatch(text, /NaN|undefined|null|Infinity/, `${p.name}, ${crime}: ${text}`);
    assert.ok(alone(r).startsWith('The '), alone(r));
    said++;
  }
  assert.ok(said > 3000, `${said}`);
  assert.equal(alone({ who: 'the police', what: 'murders', to: '2026-01-05', now: 1 }), 'The police had counted 1 murder in 2026 by January 5.');
  assert.match(alone({ who: 'the police', what: 'robberies', to: '2026-01-05', now: 1 }), /1 robbery in/);
});

test('of a new year and the one that ended, which one goes first', () => {
  const some = (through, ...rape) => ({ through, crimes: { rape } }), ended = some('2026-12-28', 232, 266, 231);
  assert.equal(first([ended], 'rape'), ended);
  assert.equal(first([some('2027-02-15', 60, 70, 66), ended], 'rape'), ended, 'in February it is still the year that ended');
  assert.equal(first([some('2027-03-15', 52, 60, 55), ended], 'rape').through, '2027-03-15');
  assert.equal(first([some('2027-03-15', 41, 60, 55), ended], 'rape'), ended, 'a new year with a handful of cases waits');
  assert.equal(first([some('2027-03-15', 52, 60), ended], 'rape'), ended, 'and so does one with nothing to stand beside');
  assert.equal(first([some('2027-03-15', 3, 4, 4), some('2026-12-31', 30, 28, 27)], 'rape').through, '2027-03-15', 'a town with few cases in both has the new one');
  assert.equal(first([some('2027-01-31', 3, 4), some('2026-12-31', 30, 28)], 'rape').through, '2027-01-31', 'nothing to compare in either');
});

test('if the count of the year before last grew too, late cases are the likely reason', () => {
  assert.equal(habitual({ to: '2026-12-19', habit: 0.0718 }), 'The 2024 count grew 7.2% in its first year too, so this does not look like a one-time change in how they count.');
  assert.match(habitual({ to: '2026-12-19', habit: 0.004 }), /^The 2024 count hardly moved in its first year, so this may be a one-time change in how they count\.$/);
  assert.match(habitual({ to: '2026-12-19', habit: -0.1288 }), /^The 2024 count went down 13% in its first year, so this may be /);
});

test('which of the two changes to print is what old numbers say', () => {
  const source = (n, more = {}) => ({ rape: { grew: n, again: [0, 0], once: [0, 0], fell: [0, 0], ...more } });
  const old = { own: source([18, 20], { again: [8, 9], once: [4, 4], fell: [1, 1] }), survey: source([274, 389], { again: [153, 196], once: [27, 53], fell: [15, 86] }), index: source([87, 137], { fell: [4, 16] }) };
  const ask = (more) => alike(old, { crime: 'rape', last: 266, then: 231, ...more });
  assert.deepEqual(ask({}), { by: 'own', kind: 'grew', n: [18, 20] });
  assert.deepEqual(ask({ habit: 0.07 }), { by: 'own', kind: 'again', n: [8, 9] });
  assert.deepEqual(ask({ habit: 0 }), { by: 'own', kind: 'grew', n: [18, 20] }, 'four old reports are too few, so all of them answer');
  assert.deepEqual(ask({ habit: 0, by: 'survey' }), { by: 'survey', kind: 'once', n: [27, 53] });
  assert.deepEqual(ask({ last: 231, then: 266 }), { by: 'survey', kind: 'fell', n: [15, 86] }, 'and with one, the survey does');
  assert.deepEqual(ask({ by: 'index', habit: 0.07 }), { by: 'survey', kind: 'again', n: [153, 196] });
  assert.equal(alike(old, { crime: 'arson', last: 2, then: 1 }), null);
  // Six times in ten is not enough if chance would give it.
  assert.deepEqual([[18, 20], [8, 9], [27, 53], [15, 86], [57, 128], [7, 11], [5, 7], [260, 400]].map((n) => better({ n })), ['first', 'first', 'neither', 'report', 'neither', 'neither', 'neither', 'first']);
  assert.equal(better(null), 'neither');
});

test('what to do with what they answer', () => {
  const say = (by, found, what = 'rapes') => answers({ what, by }, found), end = ' If they count another way now, neither change can be printed until they give you both years counted the same way.';
  assert.equal(say('own', { by: 'own', kind: 'grew', n: [18, 20] }), `If cases came in late or changed category, this year’s count will move too, so print the change from the first count. In old reports from police departments where last year’s count of rapes had grown, it was the better one 18 times out of 20.${end}`);
  assert.equal(say('survey', { by: 'survey', kind: 'once', n: [27, 53] }), `If cases came in late or changed category, give both counts with the change in the survey. In old national surveys where last year’s count of rapes had grown, and the count of the year before had not, neither change was better: the one from the first count won 27 times out of 53.${end}`);
  assert.equal(say('index', { by: 'index', kind: 'fell', n: [4, 40] }, 'robberies'), `If cases came in late or changed category, print the change in the index, with both counts. In old releases of the Crime Index where last year’s count of robberies had gone down, it was the better one 36 times out of 40.${end}`);
  assert.match(say('own', { by: 'survey', kind: 'again', n: [153, 196] }), / In old national surveys where last year’s count of rapes had grown, and the count of the year before had too, it was the better one 153 times out of 196\. /);
  assert.equal(say('own', null), `If cases came in late or changed category, give both counts with the change in their report.${end}`);
});

test('how often it was right, with the numbers of today', () => {
  const { texts, rows } = tried(R), [first, rape, others] = texts, numbers = (text) => [...text.matchAll(/(\d[\d,.]*) times out of (\d[\d,]*)/g)].map((m) => [m[1], m[2]].map((n) => +n.replace(/,/g, '')));
  for (const text of texts) assert.doesNotMatch(text, /NaN|undefined|null|Infinity/);
  assert.ok(+first.match(/on ([\d,]+) old numbers/)[1].replace(/,/g, '') > 5000);
  // What the words conclude has to be there: in rapes the first count is better, by its average and by the times, and more so if the year before grew too.
  const { low, middle, grew, again, once } = R.survey.rape;
  assert.ok(low[0] < -3 && Math.abs(low[1]) < 1.5 && middle[1] < middle[0], rape);
  assert.match(rape, /points too low, on average, and the ones from the first count were \d\.\d points too (low|high)\./);
  assert.deepEqual(numbers(rape), [grew, again, once]);
  assert.ok(better({ n: grew }) === 'first' && better({ n: again }) === 'first' && again[0] / again[1] > grew[0] / grew[1] && once[0] / once[1] < 0.6);
  for (const source of ['own', 'survey', 'index']) assert.equal(better({ n: R[source].rape.grew }), 'first', source);
  // In the other crimes, only the reports of the departments are early enough, and a count that goes down is another matter.
  const [, six, fell] = rows, share = ([won, of]) => won / of;
  assert.deepEqual(numbers(others), [six[1]]);
  assert.equal(better({ n: six[1] }), 'first');
  assert.ok(share(six[2]) < 0.55 && share(six[3]) < 0.55 && better({ n: fell[2] }) === 'report' && better({ n: fell[3] }) === 'report' && share(fell[1]) <= 0.5, JSON.stringify(rows));
  assert.deepEqual(rows.map((r) => r.length), [4, 4, 4]);
});

test('the link of one answer opens it', () => {
  assert.equal(linkOf({ name: 'San Antonio', state: 'TX', by: 'survey', through: '2026-09-30' }, 'murder'), '#san-antonio-tx-murder-survey-2026');
  assert.deepEqual({ ...readLink('#dallas-tx-rape'), named: null }, { named: null, state: 'TX', crime: 'rape', from: undefined, year: undefined });
  for (const other of ['#check', '#drops', '#record', '#report', '', '#dallas-tx', '#dallas-tx-arson', '#dallas-texas-rape']) assert.equal(readLink(other), null, other);
  const towns = {}, seen = new Set();
  for (const p of [...P.places, ...N.places, ...X.places]) (towns[p.state] ??= new Set()).add(p.name);
  for (const [by, places] of [['own', P.places], ['survey', N.places], ['index', X.places]]) for (const p of places) for (const crime of Object.keys(p.crimes)) {
    const link = linkOf({ ...p, by }, crime), found = readLink(link);
    assert.deepEqual([found.named([...towns[p.state]]), found.state, found.crime, found.from, found.year], [p.name, p.state, crime, by, p.through.slice(0, 4)], link);
    assert.ok(!seen.has(link), `two answers with ${link}`);
    seen.add(link);
  }
  assert.ok(seen.size > 3000, `${seen.size}`);
});

test('a department in the national survey', () => {
  const dallas = { who: 'the Dallas police', what: 'rapes', to: '2026-09-30', now: 178, last: 202, then: 165, by: 'survey' };
  assert.equal(beside(dallas), 'The Dallas police had counted 178 rapes in 2026 by September 30, 7.9% more than the 165 they had reported to the national survey a year earlier. The new survey shows a 12% drop because the 2025 count has since grown to 202.');
  assert.equal(both(dallas), 'The Dallas police had counted 178 rapes in 2026 by September 30. The national survey has 202 for the same dates of 2025, and a year earlier it had 165.');
  assert.match(question(dallas), /^In the national survey of police chiefs for January to September 2026, your department has 202 rapes for the same dates of 2025\. In the one from a year earlier, it had 165\. Why did that count grow: late reports, /);
  assert.match(question({ ...dallas, last: 150 }), /it had 165\. Why did that count go down: corrections, /);
  assert.match(question({ ...dallas, to: '2026-12-31' }), /^In the national survey of police chiefs for 2026, your department has 202 rapes for 2025\. In the one from a year earlier, it had 165\./);
});

test('a department in the Crime Index', () => {
  const portland = { who: 'the Portland police', what: 'rapes', to: '2026-10-31', now: 284, last: 285, then: 228, by: 'index' };
  assert.equal(beside(portland), 'The Portland police had counted 284 rapes in 2026 by October 31, 25% more than the 228 the Crime Index had a year earlier. The new release shows a 0.4% drop because the 2025 count has since grown to 285.');
  assert.match(question(portland), /^In the Crime Index for January to October 2026, your department has 285 rapes for the same dates of 2025\. In the one from a year earlier, it had 228\. Why did that count grow: late reports, /);
  assert.equal(both({ ...portland, who: 'the Columbia police', to: '2026-09-30', now: 31, last: 40, then: 35 }), 'The Columbia police had counted 31 rapes in 2026 by September 30. The Crime Index has 40 for the same dates of 2025, and a year earlier it had 35.');
  assert.match(both({ ...portland, now: 0, last: 1, then: 0 }), /had counted 0 rapes .* has 1 for the same dates of 2025, and a year earlier it had 0\.$/, 'a town with no case is not one with no count');
  assert.equal(month('2026-10-31'), 'October 2026');
});

test('a count of last year that jumped is not compared: the page says why, and what to ask', () => {
  const murders = { what: 'murders', to: '2026-09-30', last: 126, then: 83, whole: 106, by: 'survey', leapt: true };
  assert.equal(leap([murders]), 'The 2025 count of murders was 83 in the survey of a year earlier and it is 126 in this survey. That is too far for late cases: the department counts something else, one of the two has only a part, or it is a mistake. The survey of the whole year had 106, fewer in twelve months than this one has in nine.');
  assert.equal(question(murders), 'In the national survey of police chiefs for January to September 2026, your department has 126 murders for the same dates of 2025. In the one from a year earlier, it had 83, and in the one for all of 2025, it had 106. Is the 126 a mistake, or did you change what you count as murders? If you changed it, how many were there in each of the two years, counted the same way?');
  assert.match(leap([{ ...murders, whole: 130 }]), /or it is a mistake\.$/, 'the year has more than its first nine months, as it should');
  assert.match(leap([{ ...murders, whole: null }]), /or it is a mistake\.$/);
  // San Jose: a count that moved as late cases could, and the FBI's numbers say that it is something else.
  const rapes = { what: 'rapes', to: '2026-09-30', last: 432, then: 362, whole: 456, by: 'survey', fbi: [[393, 583], [432, 441]] }, says = 'The 2025 count of rapes was 362 in the survey of a year earlier and it is 432 in this survey. By the FBI’s numbers, the department sends something else now: the earlier survey had 67 rapes for every 100 that the FBI has for the same dates of 2024, and this one has 98 for every 100 in 2025.';
  assert.equal(leap([rapes]), says);
  assert.equal(leap([rapes, murders]), `${leap([murders])} ${says}`);
  assert.match(question({ ...murders, whole: null }), /it had 83\. Is the 126 a mistake/);
  assert.equal(leap([{ ...murders, by: 'index', to: '2026-10-31' }, { what: 'rapes', to: '2026-10-31', last: 65, then: 29, by: 'index' }]), 'The 2025 count of murders was 83 in the release of a year earlier and it is 126 in this release, and the one of rapes was 29 and it is 65. They moved too far for late cases: the department counts something else, one of the two has only a part, or it is a mistake.');
  let many = 0;
  for (const [by, places] of [['survey', N.places], ['index', X.places]]) for (const p of places) for (const [crime, [then, whole]] of Object.entries(p.moved ?? {})) {
    const last = p.crimes[crime][1], r = { what: THEM[crime], to: p.through, last, then, whole, by, leapt: true };
    assert.ok(!kept(p.crimes[crime]) && Math.max(last, then) >= 50 && Math.abs(last / then - 1) > 0.09, `${p.name}, ${crime}: ${then}, ${last}`);
    assert.doesNotMatch(leap([r]) + question(r), /NaN|undefined|null|Infinity/, `${p.name}, ${crime}`);
    many++;
  }
  assert.ok(many > 20, `${many}`);
});

test('how the change of a year ago ended', () => {
  const dallas = { what: 'rapes', to: '2026-12-28', last: 266, then: 231.1, ago: 291.6 };
  assert.equal(ended(dallas), 'It happened a year ago too: their report had rapes down 21% for the same dates of 2025, and with the count it has now, that drop is 8.8%.');
  assert.match(ended({ ...dallas, too: false }), /^A year ago their report had rapes down 21% .* that drop is 8\.8%\.$/, 'this year does not depend on it');
  assert.equal(ended({ what: 'rapes', to: '2026-09-30', last: 432, then: 362, ago: 393, by: 'survey' }), 'It happened a year ago too: the national survey had rapes down 7.9% for the same dates of 2025, and with the count it has now, they were up 9.9%.');
  assert.match(ended({ ...dallas, last: 340, then: 310, by: 'index' }), /the Crime Index had rapes up 6\.3% .* with the count it has now, that rise is 17%\.$/);
  assert.match(ended({ ...dallas, last: 215 }), /^The change of a year ago moved too: .* that drop is 26%\.$/);
  assert.match(ended({ ...dallas, what: 'robberies', last: 231, then: 231 }), /^A year ago their report had robberies down 21% .* with the count it has now, they still are\.$/);
  assert.match(ended({ ...dallas, last: 291.6 }), /with the count it has now, they were the same as the year before\.$/);
  // Of the drops of 5% or more. A place with few cases has no count of the year before last, and one that prints last year as it stood then had nothing to correct.
  const town = (last, then, ago) => [{ crimes: { rape: [100, last, then] }, ago: { rape: ago } }];
  const some = faded([town(90, 80, 100), town(87, 80, 100), town(86, 80, 100), town(100, 80, 100), town(110, 80, 100), town(100, 96, 100), town(140, 120, 100), [{ crimes: { rape: [100, 20, 10] }, ago: {} }], [{ keeps: true, ...town(90, 80, 100)[0] }]], 'rape');
  assert.deepEqual([some.seen, some.down, some.smaller, some.gone].map((list) => list.length), [7, 5, 4, 2]);
  assert.equal(lastYear(some, { down: [1, 2, 3], smaller: [], gone: [] }), 'We know how the drops of a year ago ended. Then, 5 departments had rapes down 5% or more. With the counts that they have now, 4 of those drops are at least a third smaller, and 2 of them are gone. In the other six crimes together, none of 3 is at least a third smaller.');
  assert.match(lastYear(some, { down: [...Array(1381).keys()], smaller: [1, 2, 3, 4], gone: [] }), /In the other six crimes together, 4 of 1,381 are at least a third smaller, and none is gone\.$/);
  assert.match(lastYear(some, together([{ down: [1, 2], smaller: [1], gone: [1] }, { down: [3], smaller: [], gone: [] }])), /In the other six crimes together, 1 of 3 is at least a third smaller, and 1 is gone\.$/);
  // With what the page has today: more than one in five of the drops in rapes, and hardly any in the other six crimes.
  const each = [P.places, N.places, X.places].flat().reduce((all, p) => ((all[`${p.name}, ${p.state}`] ??= []).push(p), all), {}), ago = (crime) => faded(Object.values(each), crime), rape = ago('rape'), others = together(SIX.map(ago));
  assert.ok(rape.down.length > 40 && rape.smaller.length > rape.down.length / 5 && others.down.length > 1000 && others.smaller.length < others.down.length / 15, `${rape.smaller.length} of ${rape.down.length}, ${others.smaller.length} of ${others.down.length}`);
});

test('which drops are still there beside the first count of last year', () => {
  const town = (...counts) => [{ crimes: { rape: counts } }];
  const rape = drops([town(100, 120, 98), town(100, 120, 100), town(90, 100, 92), town(80, 100, 99), town(99, 100, 97), town(130, 100, 90), town(130, 100, 110), town(30, 60, 58), town(60, 80, 49), town(60, 80)], 'rape');
  assert.deepEqual([rape.seen, rape.down, rape.gone, rape.half, rape.up, rape.more].map((list) => list.length), [8, 6, 3, 1, 2, 1], 'a count of last year under 50 is out, and one of this year is not: that is what a drop looks like');
  assert.deepEqual(rape.gone.map((r) => r.then), [98, 100, 97], 'as many as in the first count is no drop');
  assert.deepEqual([far(rape.down).length, gone(far(rape.down)).length], [5, 2]);
  // One source for each department, in the order of the page. One that prints last year as it stood then has nothing to correct.
  const own = { keeps: true, crimes: { rape: [100, 98, 98] } }, survey = { crimes: { rape: [100, 120, 98] } }, index = { crimes: { rape: [100, 200, 98] } };
  assert.equal(drops([[own, survey, index]], 'rape').down[0].p, survey);
  assert.equal(drops([[{ crimes: { rape: [100, 120] } }, index]], 'rape').down[0].p, index, 'nothing to stand beside in the first one');
  assert.equal(drops([[own]], 'rape').seen.length, 0);
  const robbery = drops([town(100, 120, 119), town(100, 120, 119)], 'rape'), all = [{ crime: 'rape', ...rape }, { crime: 'robbery', ...robbery }];
  assert.deepEqual(holding(all), [
    'Most do. The departments here show 7 drops of 5% or more in two crimes. Beside last year’s first count, the one that they had a year earlier, 5 of them are still there. Of the 2 that are not, 2 are in rapes.',
    'So rapes are the ones to check. In 6 departments with at least 50 rapes last year, this year’s count is lower: 3 of those drops are not there, and 1 more loses over half of its size. In robberies, all 2 drops are still there.',
    'The same gap hides rises. In 1 of the 2 departments where rapes look higher, the rise is larger beside the first count.']);
  // And with what the page has today, it is what it says that it is.
  const each = {};
  for (const [by, places] of [['own', P.places], ['survey', N.places], ['index', X.places]]) for (const p of places) ((each[`${p.name}, ${p.state}`] ??= {})[by] ??= []).push(p);
  const now = ['rape', 'murder', 'larceny', 'aggravated assault', 'burglary', 'car theft', 'robbery'].map((crime) => ({ crime, ...drops(Object.values(each).map((some) => Object.values(some).map((years) => first(years, crime))), crime) }));
  assert.ok(now.every((t) => t.seen.length > 20 && gone(far(t.down)).length <= far(t.down).length / 2), 'most of them are there');
  assert.doesNotMatch(holding(now).join(' '), /NaN|undefined|null|Infinity/);
});

test('what old counts say of the numbers of any report', () => {
  const survey = (crime, to) => { const quarter = Math.ceil(to.slice(5, 7) / 3) - 1; return { grew: N.grew[crime][quarter].map((g) => g / 1000), departments: N.departments[crime][quarter], dates: part(to) }; };
  const say = (now, last, crime, to) => { const old = survey(crime, to); return past(typed({ now, last }, old.grew), { what: THEM[crime], ...old }); };
  assert.deepEqual(['2026-01-05', '2026-03-31', '2026-04-01', '2026-09-30', '2026-12-30'].map(part), ['January to March', 'January to March', 'January to June', 'January to September', 'the whole year']);
  assert.match(say(950, 1000, 'rape', '2026-03-20'), /^Last year’s count has had twelve more months to fill up\. We put what \d+ large departments had sent to the national survey of police chiefs for January to March beside what they sent a year later: in \d+ of \d+ comparisons, the count of rapes had grown enough to erase a drop like this one\.$/);
  assert.match(say(700, 1000, 'rape', '2026-12-30'), /for the whole year, the count of rapes had grown \d\.\d% on average a year later, and in (only \d+|none) of \d+ comparisons (it had|had it) grown enough to erase a drop like this one\.$/);
  assert.match(say(1000, 900, 'rape', '2026-12-30'), /had grown a year later in \d+ of \d+ comparisons, by \d\.\d% on average over all of them\. Beside the count of a year earlier, the new one would probably look higher/);
  assert.match(say(800, 1000, 'robbery', '2026-12-30'), /^The count of robberies hardly moves once it is printed\. In what \d+ large departments had sent .*, it had grown 0\.\d% on average a year later, in \d+ comparisons\.$/);
  assert.match(past(typed({ now: 1000, last: 900 }, grew('burglary')), { what: 'burglaries', departments: 13 }), /In old reports of 13 departments, the count of burglaries had grown a year later in/);
  // What the README says of a drop of 5% in rapes and of one of 20%. A new survey adds more comparisons.
  const gone = (drop, to) => { const c = typed({ now: 1000 * (1 - drop), last: 1000 }, survey('rape', to).grew); return c.times / c.of; };
  const share = (drop, to) => `${(100 * gone(drop, to)).toFixed(0)}%`, words = readFileSync(new URL('../README.md', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  if (N.surveys.at(-1).through === '2026-09-30') assert.ok(words.includes(`At the end of March, a drop of 5% in rapes would be gone in ${share(0.05, '2026-03-31')} of those comparisons, and one of 20% in ${share(0.2, '2026-03-31')}. At the end of the year it is ${share(0.05, '2026-12-31')} and ${share(0.2, '2026-12-31')}.`));
  for (const [crime, all] of Object.entries(N.grew)) all.forEach((some, quarter) => assert.ok(some.length > 30 && N.departments[crime][quarter] >= 12, `${crime}, ${quarter}`));
});

test('what the national survey says, whatever it is', () => {
  const survey = (rape, robbery = [57, 870, 1000, 998]) => ({ through: '2026-09-30', whole: { rape: [66, 20456, 21258] }, crimes: { rape, robbery } });
  assert.equal(national(survey([56, 15582, 16194, 15377])), 'The survey of January to September 2026 has rapes down 3.8%. In the 56 departments that counted the same thing both times they are down 3.8% as published, and up 1.3% beside the counts that the same departments had sent a year before. The drop is not there, and a rise that small could be chance. Robberies are down 13% both ways.');
  assert.match(national(survey([48, 4423, 4578, 4170])), /up 6\.1% beside .* The drop is not there\. Robberies/);
  assert.match(national(survey([57, 21670, 23633, 22624])), /down 4\.2% beside .* Part of the drop is only that last year has had more time to fill up\. Robberies/);
  assert.match(national(survey([57, 1000, 1060, 1010])), /Part of the drop is only that last year has had more time to fill up, and the rest could be chance\./);
  assert.match(national(survey([57, 1000, 1002, 1001])), /had sent a year before\. Robberies/, 'nothing to add');
  assert.match(national(survey([57, 1100, 1000, 990])), /they are up 10% as published, and up 11% beside .* a year before\. Robberies/);
  assert.match(national(survey([56, 15582, 16194, 15377], [57, 815, 1000, 995])), /With robberies the two ways give almost the same: down 19% and down 18%\.$/);
  assert.doesNotMatch(national(survey([56, 15582, 16194, 15377], [57, 815, 1000, 900])), /obber/, 'only when they agree');
  assert.match(national(survey([56, 15582, 16194, 15377, 43])), /could be chance\. The count of last year had grown in 43 of the 56\. Robberies are down 13% both ways\.$/);
  assert.deepEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-06-30', '2027-09-30', '2027-10-31', '2027-12-31'].map(period), ['January 2027', 'January to February 2027', 'January to March 2027', 'January to June 2027', 'January to September 2027', 'January to October 2027', '2027']);
  for (const s of N.surveys) assert.doesNotMatch(national(s) + nationalEnded(s), /NaN|undefined|null|Infinity/);
  // How the one of a year before ended.
  const two = (rape, robbery) => nationalEnded({ through: '2026-09-30', crimes: { rape: [56, 1, ...rape.slice(0, 2), 43, rape[2]], robbery: [56, 1, ...robbery.slice(0, 2), 30, robbery[2]] } });
  assert.equal(two([16194, 15377, 16456], [43304, 43199, 53756]), 'The survey of a year before shows how that ends. In these same departments it had rapes down 6.6% for January to September 2025, and with the counts they have sent since then, that drop is 1.6%. Robberies were down 19.6%, and now that drop is 19.4%.');
  assert.match(two([1010, 960, 1000], [801, 801, 1000]), /the counts they have sent since then, they were up 1\.0%\. Robberies were down 19\.9%, and now they still are\.$/);
});

test('the newest months of the site of the FBI', () => {
  // Each month has the rate and the people that it covers, those of the year before, and the two counts of the index if it has the month.
  const some = [...Array.from({ length: 12 }, (_, k) => [`2025-${String(k + 1).padStart(2, '0')}`, 98, 9, 100, 9, 100, 100]), ...[98, 96, 95, 94, 93, 90, 90, 89, 88, 80, 65].map((n, k) => [`2026-${String(k + 1).padStart(2, '0')}`, n, 9, 100, 9, ...(k < 10 ? [99, 100] : [])])];
  const site = (rape) => ({ version: '2026-12-15', crimes: { rape: { months: rape } } });
  assert.equal(newest(site(some)), 'On December 15, 2026, the FBI’s site had rapes down 35% in November 2026, 20% in October, 10% in June and 2% in January, beside the same month of the year before. They did not fall faster every month. The newer the month, the more cases are missing: some departments have sent only a part of it, and some rapes are reported months later. The Crime Index, which leaves out a department until its newest months are complete, has rapes down 1.0% in October 2026. For the months of a year ago or more, the two are 2 points apart, on average. For October 2026 they are 19. Do not take a national trend from the newest months of that site, not even for robberies.');
  // The year is said again when it is another one.
  assert.match(newest(site([...some, ['2026-12', 70, 9, 100, 9], ['2027-01', 60, 9, 100, 9]])), /rapes down 40% in January 2027, 30% in December 2026, 11% in August and 5% in March, beside/);
  assert.match(newest(site(some.map((m, k) => (k === 17 ? [m[0], 104, ...m.slice(2)] : m)))), /rapes down 35% in November 2026, down 20% in October, up 4% in June and down 2% in January,/);
  assert.equal(half2026({ version: '2026-12-15', half: { rape: [['2026-12-15', -0.0751]], robbery: [['2026-12-15', -0.162]] } }), 'On December 15, 2026, the same six months on its site were down 7.5% in rapes and down 16% in robberies.');
  // And with what the page has today: a month with no counts would leave a hole.
  assert.ok(FBI.crimes.rape.months.length >= 12 && FBI.crimes.rape.months.length <= 24 && Object.values(FBI.crimes).flatMap((c) => c.months).every((m) => [5, 7].includes(m.length) && m.slice(1).every((n) => n > 0)));
  assert.doesNotMatch(newest(FBI) + half2026(FBI), /NaN|undefined|Infinity/);
});

test('each survey has the same departments for every crime, but for one that could not send one of them, and last year had grown in all', () => {
  for (const { through, crimes, whole } of N.surveys) {
    assert.ok(crimes.rape[0] >= 35 && crimes.robbery[0] - crimes['aggravated assault'][0] <= 1 && whole.rape[0] >= crimes.rape[0], through);
    assert.ok(crimes.rape[2] > crimes.rape[3], through);
  }
  // Robberies or aggravated assaults that jumped leave out the whole department.
  for (const p of N.places) assert.ok(!Object.keys(p.moved).some((crime) => ['robbery', 'aggravated assault'].includes(crime)) || Object.values(p.crimes).every((v) => !v[2]), `${p.name} is not compared where it counts something else`);
});
