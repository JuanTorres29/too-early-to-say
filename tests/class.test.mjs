// The answers of the class exercise come from the two reports that the students read, its sentence and its question are the
// ones that the page writes, and the page of the students does not give any of them away.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { change } from '../docs/early.js';
import { beside, luck, question } from '../docs/report.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const students = read('docs/class.html'), teacher = read('docs/class-answers.html'), NEW = '2026-12-28', OLD = '2025-12-31';
const text = (part) => part.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const counts = (place, day, crime) => read('data/printed.csv').split(/\r?\n/).map((line) => line.split(',')).filter((r) => r[0] === place && r[1] === day && r[2] === crime)[0].slice(3).map(Number);
const says = (x) => `${x < 0 ? '−' : '+'}${Math.abs(100 * x).toFixed(1)}%`, whole = (n) => Math.round(n).toLocaleString('en-US');
const rule = (a, b) => 2 * Math.sqrt(a + b);
const rows = (html) => [...html.matchAll(/<tr><th scope="row">([\s\S]*?)<\/th>([\s\S]*?)<\/tr>/g)].map((r) => [r[1], ...[...r[2].matchAll(/<td>(.*?)<\/td>/g)].map((d) => d[1])]);
const part = (html, id) => html.match(new RegExp(`<(\\w+) id="${id}">([\\s\\S]*?)</\\1>`))[2];

/** What a student works out: this year's headline with the last count and with the first one, and how the one of a year ago ended. */
function work(place, now, then, crime, days) {
  const [a, b] = counts(place, now, crime), [c, d] = counts(place, then, crime);
  return [whole(a), whole(b), says(change(a, b)), whole(c), whole(c * days), says(change(a, c * days)), whole(d), says(change(c, d)), whole(d * days), says(change(b, d * days))];
}

test('the table of answers is what the two reports have', () => {
  const table = rows(part(teacher, 'answers'));
  ['rape', 'robbery'].forEach((crime, i) => {
    const [a, b] = counts('Dallas', NEW, crime);
    assert.deepEqual(table.map((r) => r[i + 1]), [...work('Dallas', NEW, OLD, crime, 362 / 365), whole(rule(a, b))]);
  });
  assert.deepEqual(rows(part(teacher, 'oakland')).map((r) => r[1]), work('Oakland', '2026-08-23', '2025-08-24', 'total', 235 / 236));
});

test('the worksheet of the students has the same rows, and they are empty', () => {
  const sheet = rows(students);
  assert.deepEqual(sheet.map((r) => r[0]), rows(part(teacher, 'answers')).map((r) => r[0]));
  assert.ok(sheet.every((r) => r.length === 3 && r.slice(1).every((box) => /^<input type="text"[^>]*>$/.test(box) && !box.includes('value='))));
});

test('the page of the students does not give the answers', () => {
  const shown = text(students.replace(/<style>[\s\S]*?<\/style>/, ''));
  for (const [, ...cells] of rows(part(teacher, 'answers'))) for (const cell of cells) assert.ok(!new RegExp(`(?<![\\d.,])${cell.replace(/[+.]/g, '\\$&')}(?![\\d,])`).test(shown), cell);
  assert.ok(!students.includes('class-answers.html'));
});

test('the sentence and the question of the answers are the ones of the page', () => {
  const [now, last] = counts('Dallas', NEW, 'rape'), [old] = counts('Dallas', OLD, 'rape');
  const r = { who: 'the Dallas police', what: 'rapes', to: NEW, now, last, then: old * 362 / 365, about: true, old: { day: OLD, more: 3, count: old } };
  assert.equal(text(part(teacher, 'sentence')), beside(r));
  assert.ok(question(r).startsWith(text(part(teacher, 'question'))));
  assert.ok(Math.abs(now - last) < rule(now, last) && Math.abs(change(now, last)) < luck(now, last), 'the drop of 13% can be chance, by the rule of the class and by the one of the page');
});

test('the numbers in the text of the answers', () => {
  const words = text(teacher), [now, last] = counts('Dallas', NEW, 'rape'), [old, before] = counts('Dallas', OLD, 'rape'), days = 362 / 365;
  // The rows of the two reports: rape, sexual assault with an object and sodomy, each with family violence and without it.
  const wide = { now: [40, 192, 13, 36, 25, 84], last: [65, 201, 19, 37, 32, 79], old: [57, 176, 18, 35, 28, 76] };
  const sum = (list) => list.reduce((s, n) => s + n, 0), [a, b, c] = [wide.now, wide.last, wide.old].map(sum);
  assert.deepEqual([wide.now, wide.last, wide.old].map((list) => list[0] + list[1]), [now, last, old]);
  for (const say of [
    `40 and 192 make ${now} this year, and 65 and 201 make ${last} last year`, `a drop of ${says(change(now, last)).slice(1)}, so the headline is that rapes fell 13%`,
    `${says((change(40, 65) + change(192, 201)) / 2)} is the average of those two, and ${says((now - last) / now)} comes from dividing by this year’s count`,
    `57 and 176 make ${old}. The new report has at least ${last - old} more`, `it will end near ${whole(now * last / (old * days))}`,
    `rapes fell 21%, from ${before} to ${old}. With the ${last} of the new report that drop is ${says(change(last, before * days)).slice(1)}`,
    `the two years add up to ${now + last}, and twice the square root of that is ${whole(rule(now, last))}. They differ by ${last - now}`, 'In robberies the rule gives 121, and the two years differ by 340',
    `the report has ${a} this year and ${b} last year, a drop of ${says(change(a, b)).slice(1)}. The old report had ${c} too. Without its three days the change is ${says(change(a, c * days))}`,
    `the rule gives ${whole(rule(14863, 18611))}, and the two years differ by ${whole(18611 - 14863)}`, `The old one had ${whole(24698 * 235 / 236)} without its extra day`,
  ]) assert.ok(words.includes(say), say);
  assert.equal(says(change(old, before)), '−20.7%');
  assert.ok(Math.abs(40 - 57 * days) < rule(40, 57 * days) && Math.abs(192 - 176 * days) < rule(192, 176 * days), 'chance alone could move each of the two rows');
});

test('the seven steps take an hour', () => {
  const minutes = [...students.matchAll(/<span>(\d+) minutes<\/span>/g)].map((m) => +m[1]);
  assert.equal(minutes.length, 7);
  assert.equal(minutes.reduce((s, n) => s + n, 0), 60);
});

test('every file that the class opens is there', () => {
  const files = [...(students + teacher).matchAll(/(?:href|src)="(class[^":#]*)"/g)].map((m) => m[1]);
  assert.ok(files.length >= 7);
  for (const file of files) assert.ok(existsSync(new URL(`../docs/${file}`, import.meta.url)), file);
});
