// The answers of the class exercise come from the two reports that the students read, and its sentence and its question are
// the ones that the page writes.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { change } from '../docs/early.js';
import { beside, luck, question } from '../docs/report.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const html = read('docs/class.html'), NEW = '2026-12-28', OLD = '2025-12-31';
const text = (part) => part.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const counts = (day, crime) => read('data/printed.csv').split(/\r?\n/).map((line) => line.split(',')).filter((r) => r[0] === 'Dallas' && r[1] === day && r[2] === crime)[0].slice(3).map(Number);
const says = (x) => `${x < 0 ? '−' : '+'}${Math.abs(100 * x).toFixed(1)}%`;

test('the table of answers is what the two reports have', () => {
  const rows = [...html.match(/<table id="answers">[\s\S]*?<\/table>/)[0].matchAll(/<tr><th scope="row">[\s\S]*?<\/tr>/g)].map((r) => [...r[0].matchAll(/<td>(.*?)<\/td>/g)].map((d) => d[1]));
  ['rape', 'robbery'].forEach((crime, i) => {
    const [now, last] = counts(NEW, crime), [old] = counts(OLD, crime), then = old * 362 / 365;
    assert.deepEqual(rows.map((r) => r[i]), [now, last, says(change(now, last)), old, Math.round(then), says(change(now, then))].map((x) => (typeof x === 'number' ? x.toLocaleString('en-US') : x)));
  });
});

test('the sentence and the question of the answers are the ones of the page', () => {
  const [now, last] = counts(NEW, 'rape'), [old] = counts(OLD, 'rape');
  const r = { who: 'the Dallas police', what: 'rapes', to: NEW, now, last, then: old * 362 / 365, about: true, old: { day: OLD, more: 3, count: old } };
  assert.equal(text(html.match(/<blockquote id="sentence">([\s\S]*?)<\/blockquote>/)[1]), beside(r));
  assert.ok(question(r).startsWith(text(html.match(/<blockquote id="question">([\s\S]*?)<\/blockquote>/)[1])));
  assert.equal(Math.round(100 * luck(now, r.then)), 18);
  assert.match(html, /chance alone can move it 18 points either way/);
});

test('every file that the class opens is there', () => {
  const files = [...html.matchAll(/(?:href|src)="(class\/[^"]+)"/g)].map((m) => m[1]);
  assert.ok(files.length >= 4);
  for (const file of files) assert.ok(existsSync(new URL(`../docs/${file}`, import.meta.url)), file);
});
