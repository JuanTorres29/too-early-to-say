import { ENTERED, FEW, caught, check, day, fromTable, guess, iso, open, periods, plusDays, span, table, yearAt } from './early.js';
import { MONTHS, SIX, THEM, alike, alone, answers, asPrinted, asTwo, beside as sideBySide, better, both, byChance, count, drops, ended, faded, far, first, gone, habitual, half2026, holding, indexed, kept, lastYear, later, leap, linkOf, long, luck, month, monthly, national, nationalEnded, newest, part, past, period, question, readLink, size, title, together, tried, typed, upper } from './report.js';

const $ = (id) => document.getElementById(id), json = async (name) => (await fetch(`${name}.json`)).json();
const rest = Promise.all(['survey', 'index', 'printed', 'half', 'watch', 'places', 'fbi', 'record'].map(json)), D = await json('data');
const signed = (x, digits = 1) => { const p = (100 * x).toFixed(digits); return `${+p > 0 ? '+' : ''}${p.replace('-', '−')}%`; };
const moved = (x) => (Math.abs(100 * x) < 0.05 ? 'did not change' : `${x > 0 ? 'rose' : 'fell'} ${size(x)}%`);
const escape = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const el = (tag, attributes, text = '') => `<${tag} ${Object.entries(attributes).map(([k, v]) => `${k}="${v}"`).join(' ')}>${text}</${tag}>`;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const onWidth = (node, draw) => new ResizeObserver(([e]) => draw(Math.round(e.contentRect.width))).observe(node);

// A box that follows the pointer with what each mark says.
const tip = $('tip');
document.addEventListener('pointermove', (e) => {
  const text = e.target.closest?.('[data-tip]')?.dataset.tip;
  tip.classList.toggle('on', Boolean(text));
  if (!text) return;
  tip.textContent = text;
  tip.style.left = `${Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 10)}px`;
  tip.style.top = `${e.clientY + tip.offsetHeight + 24 > innerHeight ? e.clientY - tip.offsetHeight - 14 : e.clientY + 18}px`;
});

// --- The headline ---

const NAMES = { rape: ['Rapes', 'rapes'], fraud: ['Fraud cases', 'fraud cases'], robbery: ['Robberies', 'robberies'] };
const name = (city, crime) => (city === 'Los Angeles' && crime === 'fraud' ? ['Identity thefts', 'identity thefts'] : NAMES[crime]);
const at = (year, n) => `${year + Math.floor(n / 24)}-${String(Math.floor((n % 24) / 2) + 1).padStart(2, '0')}-${n % 2 ? 15 : '01'}`;
const show = { city: 'New York', crime: 'rape', year: 2017 };
let S, i = 1;

/** What the data said on each first and fifteenth since the year ended. */
function load() {
  const all = D.cities[show.city].crimes[show.crime];
  const sums = (year) => { let s = 0; const c = [0]; for (const n of all[year]) c.push((s += n)); return c; };
  const now = sums(show.year), old = sums(show.year - 1), on = (c, n) => c[Math.min(n, c.length - 1)];
  const skip = D.skip.some(([city, year]) => city === show.city && year === show.year);
  S = [];
  for (let n = 0; ; n++) {
    const d = at(show.year + 1, n), last = d >= D.read, when = last ? 9999 : 24 + n, a = on(now, when), b = on(old, when + 24), c = on(old, when);
    S.push({ day: last ? D.read : d, now: a, old: b, change: a / b - 1, fair: skip ? NaN : a / c - 1 });
    if (last) break;
  }
  i = Math.min(i, S.length - 1);
  $('when').max = S.length - 1;
}

function say() {
  const p = S[i], end = S.at(-1), [Name, plain] = name(show.city, show.crime), later = [end.now - p.now, end.old - p.old].map(count);
  $('headline').textContent = `${Name} in ${show.city} ${moved(p.change)} in ${show.year}`;
  $('headline').style.setProperty('--dry', Math.min(1, Math.max(0, (p.now / end.now - 0.78) / 0.22)).toFixed(3));
  $('asof').textContent = p === end ? `That is what the city’s data say now, on ${long(p.day)}.` : `That is what the city’s data said on ${long(p.day)}.`;
  $('counts').textContent = p === end ? `There are ${count(p.now)} ${plain} of ${show.year} on record, and ${count(p.old)} of ${show.year - 1}.`
    : `There were ${count(p.now)} ${plain} of ${show.year} on record, and ${count(p.old)} of ${show.year - 1}. Since that day, ${later[0]} more of ${show.year} have come in, and ${later[1]} more of ${show.year - 1}.${Number.isNaN(p.fair) ? '' : ` With ${show.year - 1} as it stood a year earlier, the change was ${signed(p.fair)}.`}`;
  $('when').value = i;
  $('when').setAttribute('aria-valuetext', `${long(p.day)}: ${moved(p.change)}`);
}

let width = 0, mark = () => {};
function draw() {
  if (!width) return;
  const wide = width > 640, H = wide ? 270 : 240, L = 46, R = wide ? 128 : 18, T = 18, B = 38;
  const all = S.flatMap((p) => [p.change, p.fair]).filter((v) => !Number.isNaN(v)).concat(0), lo = Math.min(...all), hi = Math.max(...all), pad = Math.max(0.012, (hi - lo) * 0.14), range = hi - lo + 2 * pad;
  const y = (v) => T + ((hi + pad - v) / range) * (H - B - 34 - T), x = (n) => L + (n / (S.length - 1)) * (width - L - R);
  const step = [0.02, 0.05, 0.1, 0.2, 0.5].find((s) => range / s < 5.5) ?? 1, ticks = [];
  for (let n = Math.ceil((lo - pad) / step); n * step <= hi + pad; n++) ticks.push(n * step);
  const path = (key) => S.map((p, n) => (Number.isNaN(p[key]) ? '' : `${n && !Number.isNaN(S[n - 1][key]) ? 'L' : 'M'}${x(n).toFixed(1)} ${y(p[key]).toFixed(1)}`)).join('');
  const years = S.map((p, n) => [p.day, n]).filter(([d]) => d.endsWith('-01-01')), every = Math.ceil(years.length / (width / 62));
  const end = S.at(-1), mid = Math.round(S.length * (wide ? 0.34 : 0.42)), fair = !Number.isNaN(S[mid].fair), above = fair && S[mid].fair > S[mid].change;
  $('line').innerHTML = `<svg viewBox="0 0 ${width} ${H}" height="${H}" role="img" aria-label="The change from the year before, by the day on which the data are read. In the middle of January it was ${signed(S[1].change)}, and now it is ${signed(end.change)}.">`
    + ticks.map((v) => el('line', { x1: L, x2: width - R, y1: y(v), y2: y(v), stroke: v ? 'var(--rule)' : 'var(--quiet)', 'stroke-width': v ? 1 : 1.5 }) + el('text', { x: L - 8, y: y(v) + 4.5, 'text-anchor': 'end' }, v ? signed(v, 0) : '0')).join('')
    + el('path', { d: path('fair'), fill: 'none', stroke: 'var(--quiet)', 'stroke-width': 2, 'stroke-dasharray': '1 6', 'stroke-linecap': 'round' })
    + el('path', { d: path('change'), fill: 'none', stroke: 'var(--ink)', 'stroke-width': 3, 'stroke-linejoin': 'round' })
    + (fair ? el('text', { x: x(mid), y: y(S[mid].fair) + (above ? -12 : 22), 'text-anchor': 'middle', class: 'over' }, 'with last year as it stood then') : '')
    + el('text', { x: x(mid), y: y(S[mid].change) + (above ? 24 : -12), 'text-anchor': 'middle', class: 'say over' }, 'as read each day')
    + (wide ? el('text', { x: width - R + 12, y: y(end.change) + 5, class: 'say' }, `${signed(end.change)} now`) : '')
    + years.filter((_, n) => n % every === 0).map(([d, n]) => el('text', { x: x(n), y: H - 3, 'text-anchor': n ? 'middle' : 'start' }, d.slice(0, 4))).join('')
    + el('line', { id: 'drop', stroke: 'var(--ink)', 'stroke-width': 1.5, y2: H - B }) + el('circle', { id: 'dot', r: 7, stroke: 'var(--paper)', 'stroke-width': 3, fill: 'var(--ink)' }) + '</svg>';
  $('time').style.setProperty('--left', `${L - 13}px`);
  $('time').style.setProperty('--right', `${R - 13}px`);
  mark = () => {
    const across = x(i), up = y(S[i].change);
    for (const [id, key, value] of [['drop', 'x1', across], ['drop', 'x2', across], ['drop', 'y1', up], ['dot', 'cx', across], ['dot', 'cy', up]]) $(id).setAttribute(key, value);
  };
  mark();
}

const options = (node, list, value) => { node.innerHTML = list.map(([v, text]) => el('option', { value: escape(v) }, escape(text))).join(''); node.value = value; };
function choose() {
  const good = D.dots.filter(([city, crime]) => city === show.city && crime === show.crime).map(([, , year]) => year);
  if (!good.includes(show.year)) show.year = good.at(-1);
  options($('city'), Object.keys(D.cities).map((v) => [v, `in ${v}`]), show.city);
  options($('crime'), Object.keys(D.cities[show.city].crimes).map((v) => [v, name(show.city, v)[0]]), show.crime);
  options($('year'), good.map((v) => [v, `in ${v}`]), show.year);
  load(); say(); draw();
}
for (const key of ['city', 'crime', 'year']) $(key).addEventListener('change', (e) => { stop(); show[key] = key === 'year' ? +e.target.value : e.target.value; i = 1; choose(); });

let playing = 0;
function stop() { cancelAnimationFrame(playing); playing = 0; $('play').textContent = 'Let time pass'; }
$('when').addEventListener('input', (e) => { stop(); i = +e.target.value; say(); mark(); });
$('play').addEventListener('click', () => {
  if (playing) return stop();
  if (i >= S.length - 1) i = 1;
  if (still.matches) { i = S.length - 1; say(); return mark(); }
  const from = i, start = performance.now();
  $('play').textContent = 'Stop';
  playing = requestAnimationFrame(function go(t) {
    const f = Math.min(1, Math.max(0, t - start) / 3800), n = Math.round(from + (S.length - 1 - from) * f ** 1.7);
    if (n !== i) { i = n; say(); mark(); }
    if (f < 1) playing = requestAnimationFrame(go); else stop();
  });
});
choose();
onWidth($('time'), (w) => { width = w; draw(); });

const [N, X, P, HALF, W, PLACES, FBI, R] = await rest;

// --- Two lines of the same report ---

const total = (rows, a, b) => rows.reduce((s, r) => s + r[a], 0) / rows.reduce((s, r) => s + r[b], 0) - 1, LINES = ['robbery', 'sexual assault'], linesOf = (crime) => D.weeks.filter((w) => w[0] === crime);
$('weeks').innerHTML = LINES.map((crime, n) => `<div><h3>${crime[0].toUpperCase() + crime.slice(1)}</h3><p class="said small"><span class="p">as printed, <b>${signed(total(linesOf(crime), 2, 3), 0)}</b></span><span class="n">the same weeks now, <b>${signed(total(linesOf(crime), 5, 6), 0)}</b></span></p><div id="weeks-${n}"></div></div>`).join('');
LINES.forEach((crime, n) => onWidth($(`weeks-${n}`), (W) => {
  const rows = linesOf(crime), H = 270, L = 44, T = 10, B = 26, top = 85, y = (v) => T + ((top - v) / (2 * top)) * (H - T - B), step = (W - L) / rows.length, x = (k) => L + step * (k + 0.5), apart = Math.ceil(110 / step);
  $(`weeks-${n}`).innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${crime}: the change of the last seven days from the same days of the year before, in each weekly report. As printed, and as the same data say now.">`
    + [-80, -40, 0, 40, 80].map((v) => el('line', { x1: L, x2: W, y1: y(v), y2: y(v), stroke: v ? 'var(--rule)' : 'var(--quiet)', 'stroke-width': v ? 1 : 1.5 }) + el('text', { x: L - 8, y: y(v) + 4.5, 'text-anchor': 'end' }, v ? signed(v / 100, 0) : '0')).join('')
    + rows.map((r, k) => el('rect', { x: x(k) - Math.max(1.5, step * 0.33), width: Math.max(3, step * 0.66), y: Math.min(y(0), y(r[4])), height: Math.max(1, Math.abs(y(r[4]) - y(0))), fill: 'var(--wet)' })).join('')
    + rows.map((r, k) => el('circle', { cx: x(k), cy: y(Math.max(-top, Math.min(top, r[7]))), r: step > 6 ? 3.6 : 2.7, fill: 'var(--ink)', stroke: 'var(--paper)', 'stroke-width': 1.2 })).join('')
    + rows.map((r, k) => el('rect', { x: L + step * k, y: T, width: step, height: H - T - B, fill: 'transparent', 'data-tip': `Seven days to ${long(r[1])}. Printed: ${r[2]}, against ${r[3]} (${signed(r[4] / 100, 0)}). Now: ${r[5]}, against ${r[6]} (${signed(r[7] / 100, 0)}).` })).join('')
    + rows.map((r, k) => (k % apart === 0 && k < rows.length - 40 / step ? el('text', { x: x(k), y: H - 4, 'text-anchor': k ? 'middle' : 'start' }, `${MONTHS[+r[1].slice(5, 7) - 1].slice(0, 3)} ${r[1].slice(0, 4)}`) : '')).join('') + '</svg>';
}));
$('weeks-table').innerHTML = '<tr><th>Seven days to</th><th>Robbery, printed</th><th>Robbery, now</th><th>Sexual assault, printed</th><th>Sexual assault, now</th></tr>'
  + linesOf('robbery').map((r) => { const s = linesOf('sexual assault').find((w) => w[1] === r[1]); return `<tr><td>${long(r[1])}</td>${[r, s].map((q) => `<td>${q[2]} / ${q[3]} (${signed(q[4] / 100, 0)})</td><td>${q[5]} / ${q[6]} (${signed(q[7] / 100, 0)})</td>`).join('')}</tr>`; }).join('');

// --- Seven cities ---

const PANELS = [['rape', 'Rape'], ['fraud', 'Fraud'], ['robbery', 'Robbery']], cities = Object.keys(D.cities);
$('cities').innerHTML = PANELS.map(([crime, title]) => `<div><h3>${title}</h3><p class="small quiet">Too low in ${D.summary[crime].too_low} of ${D.summary[crime].comparisons}</p><div id="dots-${crime}"></div></div>`).join('');
PANELS.forEach(([crime, title], n) => onWidth($(`dots-${crime}`), (W) => {
  const names = n === 0 || innerWidth <= 820, L = names ? 132 : 6, R = 16, row = 34, H = row * cities.length + 34, x = (v) => L + ((v + 18) / 19.5) * (W - L - R);
  $(`dots-${crime}`).innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${title}: how many points below the figure of today the January reading was, by city and year">`
    + [-15, -10, -5, 0].map((v) => el('line', { x1: x(v), x2: x(v), y1: 0, y2: row * cities.length, stroke: v ? 'var(--rule)' : 'var(--quiet)', 'stroke-width': v ? 1 : 1.5 }) + el('text', { x: x(v), y: H - 12, 'text-anchor': 'middle' }, v ? String(v).replace('-', '−') : '0')).join('')
    + cities.map((city, k) => (names ? el('text', { x: 0, y: row * (k + 0.5) + 5, class: 'say' }, city) : '')
      + D.dots.filter((d) => d[0] === city && d[1] === crime).map(([, , year, read, now]) => {
        const wrong = (read < 0) !== (now < 0);
        return el('circle', { cx: x(Math.max(-17.5, read - now)), cy: row * (k + 0.5), r: 5.5, fill: wrong ? 'var(--ink)' : 'var(--paper)', 'fill-opacity': wrong ? 1 : 0.4, stroke: 'var(--ink)', 'stroke-width': 1.5, 'data-tip': `${city}, ${year}. In January: ${signed(read / 100)}. Now: ${signed(now / 100)}.` });
      }).join('')).join('') + '</svg>';
}));
$('crimes').innerHTML = '<tr><th>The change from the year before</th><th>Times it was read</th><th>Too low</th><th>Points off, on average</th><th>Pointed the wrong way</th><th>With last year as it stood then: points off</th><th>Wrong way</th></tr>'
  + PANELS.map(([crime, title]) => { const s = D.summary[crime]; return `<tr><td>${title}</td><td>${s.comparisons}</td><td>${s.too_low}</td><td>${Math.abs(s.mean_miss).toFixed(1)}</td><td>${s.wrong_way}</td><td>${s.fair_size.toFixed(1)}</td><td>${s.fair_wrong_way} of ${s.fair_comparisons}</td></tr>`; }).join('');

// --- The national survey and the Crime Index ---

/** A bar for each change as it was published, a dot for the same one beside the count of a year before and, if they are known, a line for what is said now of the same months, or for what another source says. */
function bars(node, { list, slots, labels, low, high, ticks, label }) {
  onWidth(node, (W) => {
    const H = 270 + 18 * (new Set(labels.map((l) => l[2])).size - 1), L = 44, R = 56, T = 10, B = H - 244, step = (W - L - R) / slots, end = list.at(-1), lined = list.filter((s) => s.now !== undefined), told = end.fair ?? lined.at(-1).now, below = told > end.published ? 1 : -1;
    const y = (v) => T + ((high - v) / (high - low)) * (H - T - B), x = (slot) => L + step * (slot + 0.5);
    node.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${label} In the last one, ${signed(end.published)} and ${signed(told)}.">`
      + ticks.map((v) => el('line', { x1: L, x2: W - R + 6, y1: y(v), y2: y(v), stroke: v ? 'var(--rule)' : 'var(--quiet)', 'stroke-width': v ? 1 : 1.5 }) + el('text', { x: L - 8, y: y(v) + 4.5, 'text-anchor': 'end' }, v ? signed(v, 0) : '0')).join('')
      + list.map((s) => el('rect', { x: x(s.slot) - step * 0.4, width: step * 0.8, y: Math.min(y(0), y(s.published)), height: Math.max(1, Math.abs(y(s.published) - y(0))), fill: 'var(--wet)' })).join('')
      + lined.map((s) => el('line', { x1: x(s.slot) - step * 0.44, x2: x(s.slot) + step * 0.44, y1: y(s.now), y2: y(s.now), stroke: 'var(--paper)', 'stroke-width': 5 }) + el('line', { x1: x(s.slot) - step * 0.44, x2: x(s.slot) + step * 0.44, y1: y(s.now), y2: y(s.now), stroke: 'var(--ink)', 'stroke-width': 2.2 })).join('')
      + list.filter((s) => s.fair !== undefined).map((s) => el('circle', { cx: x(s.slot), cy: y(s.fair), r: 4.2, fill: 'var(--ink)', stroke: 'var(--paper)', 'stroke-width': 1.4 })).join('')
      + [[told, 'say over', -1], [end.published, 'over', 1]].map(([v, kind, side]) => el('text', { x: W - R + 10, y: y((told + end.published) / 2) + 5 + side * below * Math.max(9, Math.abs(y(told) - y(end.published)) / 2), class: kind }, signed(v))).join('')
      + list.map((s) => el('rect', { x: x(s.slot) - step / 2, y: T, width: step, height: H - T - B, fill: 'transparent', 'data-tip': s.tip })).join('')
      + labels.map(([slot, text, row]) => el('text', { x: x(slot), y: H - B + 22 + 18 * row, 'text-anchor': 'middle' }, text)).join('') + '</svg>';
  });
}
const span20 = (list) => [Math.floor(20 * Math.min(...list)) / 20, Math.ceil(20 * Math.max(...list)) / 20], mean = (list) => list.reduce((s, g) => s + g, 0) / list.length;

$('fbi-says').textContent = newest(FBI);
$('fbi-half').textContent = half2026(FBI);
$('fbi-day').textContent = `on the FBI’s site on ${long(FBI.version)}`;
$('fbi').innerHTML = [['rape', 'Rape'], ['robbery', 'Robbery']].map(([crime, title]) => `<div><h3>${title}</h3><div id="fbi-${crime}"></div></div>`).join('');
{ const all = Object.values(FBI.crimes).flatMap((c) => c.months), [low, high] = span20(all.flatMap((m) => [monthly(m), indexed(m) ?? 0])), start = +all[0][0].slice(0, 4), slot = (m) => 13 * (m[0].slice(0, 4) - start) + +m[0].slice(5) - +all[0][0].slice(5);
  $('fbi-many').textContent = `${FBI.crimes.rape.departments} for rapes and ${FBI.crimes.robbery.departments} for robberies`;
  for (const [crime, title] of [['rape', 'Rape'], ['robbery', 'Robbery']]) { const list = FBI.crimes[crime].months, years = [...new Set(list.map((m) => m[0].slice(0, 4)))];
    bars($(`fbi-${crime}`), { slots: slot(list.at(-1)) + 1, low, high, ticks: [-0.3, -0.2, -0.1, 0, 0.1].filter((v) => v >= low && v <= high),
      labels: [...list.filter((m) => m[0].slice(5) % 3 === 1).map((m) => [slot(m), MONTHS[m[0].slice(5) - 1].slice(0, 3), 0]), ...years.map((year) => { const some = list.filter((m) => m[0].startsWith(year)).map(slot); return [mean([some[0], some.at(-1)]), year, 1]; })],
      label: `${title}: the change of each month from the same month of the year before, on the FBI’s site and in the Crime Index.`,
      list: list.map((m) => ({ slot: slot(m), published: monthly(m), now: indexed(m), tip: `${month(m[0])} on the FBI’s site: ${m[1].toFixed(2)} for every 100,000 people, against ${m[3].toFixed(2)} a year before (${signed(monthly(m))}). Its departments cover ${Math.round(m[2] / 1e6)} million people, and a year before they covered ${Math.round(m[4] / 1e6)} million.${m.length > 5 ? ` In the Crime Index: ${count(m[5])}, against ${count(m[6])} (${signed(indexed(m))}).` : ''}` })) }); }
  $('fbi-table').innerHTML = `<tr><th>Month</th>${['Rape', 'Robbery'].map((title) => `<th>${title}, on the FBI’s site</th><th>in the Crime Index</th>`).join('')}<th>People that the FBI’s rate covers</th></tr>`
    + FBI.crimes.rape.months.map((m, k) => `<tr><td>${month(m[0])}</td>${[m, FBI.crimes.robbery.months[k]].map((q) => `<td>${signed(monthly(q))}</td><td>${q.length > 5 ? signed(indexed(q)) : ''}</td>`).join('')}<td>${Math.round(m[2] / 1e6)} million</td></tr>`).reverse().join(''); }

const TOLD = [['rape', 'Rape'], ['robbery', 'Robbery'], ['aggravated assault', 'Aggravated assault'], ['murder', 'Murder']];
const surveyed = (crime) => N.surveys.map(({ through, crimes }) => { const [many, now, last, then] = crimes[crime]; return { through, many, now, last, then, published: now / last - 1, fair: now / then - 1 }; });
$('survey-says').textContent = national(N.surveys.at(-1));
$('survey-ended').textContent = nationalEnded(N.surveys.at(-1));
{ const many = N.surveys.map((s) => s.crimes.rape[0]), rape = surveyed('rape').map((s) => s.last / s.then - 1), robbery = surveyed('robbery').map((s) => s.last / s.then - 1), up = rape.filter((g) => g > 0).length;
  $('survey-many').textContent = `from ${Math.min(...many)} to ${Math.max(...many)} in each survey`;
  const [now, then] = N.surveys.at(-1).published, days = (new Date(now) - new Date(`${now.slice(0, 4)}${then.slice(4)}`)) / 864e5;          // two surveys do not come out on the same day of the year
  $('survey-when').textContent = Math.abs(days) > 3 ? ` The last survey came out on ${long(now)}, ${Math.abs(days)} days ${days > 0 ? 'later' : 'earlier'} in the year than the one before it, so its count of this year had a little ${days > 0 ? 'more' : 'less'} time.` : '';
  $('survey-grew').textContent = `It happens every time. In ${up === rape.length ? `the ${up}` : `${up} of the ${rape.length}`} surveys since 2021, the count of last year’s rapes was higher than the one that the same departments had sent a year before, by ${size(mean(rape))}% on average. For robberies it was ${size(mean(robbery))}%.`; }
$('surveys').innerHTML = TOLD.slice(0, 2).map(([crime, title]) => `<div><h3>${title}</h3><div id="survey-${crime}"></div></div>`).join('');
{ const years = [...new Set(N.surveys.map((s) => s.through.slice(0, 4)))], [low, high] = span20(['rape', 'robbery'].flatMap((crime) => surveyed(crime).flatMap((s) => [s.published, s.fair])));
  for (const [crime, title] of TOLD.slice(0, 2)) bars($(`survey-${crime}`), { slots: 5 * years.length - 1, labels: years.map((year, k) => [5 * k + 1.5, year, 0]), low, high, ticks: [-0.2, -0.1, 0, 0.1],
    label: `${title}: the change from the same dates of the year before in each of ${N.surveys.length} national surveys, as published and beside what the same departments had sent a year before.`,
    list: surveyed(crime).map((s) => ({ ...s, slot: 5 * years.indexOf(s.through.slice(0, 4)) + Math.ceil(s.through.slice(5, 7) / 3) - 1, tip: `${upper(period(s.through))}, ${s.many} departments. Published: ${count(s.now)}, against ${count(s.last)} (${signed(s.published)}). A year before they had sent ${count(s.then)} (${signed(s.fair)}).` })) }); }
$('survey-table').innerHTML = `<tr><th>The survey of</th><th>Departments</th>${TOLD.map(([, title]) => `<th>${title}, as published</th><th>${title}, beside what they had sent</th>`).join('')}</tr>`
  + N.surveys.map((s, k) => `<tr><td><a href="${escape(s.report)}">${period(s.through)}</a></td><td>${s.crimes.rape[0]}</td>${TOLD.map(([crime]) => { const { published, fair } = surveyed(crime)[k]; return `<td>${signed(published)}</td><td>${signed(fair)}</td>`; }).join('')}</tr>`).reverse().join('');

const released = (crime) => X.releases.map((r) => { const [many, now, last, then, , sinceNow, sinceLast] = r[crime]; return { to: `${r.month}-28`, many, count: now, last, then, published: now / last - 1, fair: now / then - 1, now: sinceNow / sinceLast - 1 }; });
const until = (to) => (to.slice(5, 7) === '01' ? month(to) : `January to ${month(to)}`);
{ const rape = released('rape'), robbery = released('robbery'), old = rape.slice(0, -1), worst = rape.find((r) => r.to.startsWith('2026-01')), many = [...rape, ...robbery].map((r) => r.many), off = (list, key) => (100 * mean(list.slice(0, -1).map((r) => Math.abs(r[key] - r.now)))).toFixed(1);
  const way = (x) => `${x < 0 ? 'down' : 'up'} ${size(x)}%`;
  $('index-worst').textContent = `With only ${month(worst.to)} in, rapes were ${way(worst.published)}. Beside what the index had a year before from the same ${worst.many} departments, they were ${way(worst.fair)}. Today it has that January ${way(worst.now)}.`;
  $('index-off').textContent = `In the ${old.length} releases before the last one, the published change of rapes was ${off(rape, 'published')} points away, on average, from what the index says today of the same months. Beside the release of a year before, it was ${off(rape, 'fair')} points away. Robberies hardly come in late, and for them both ways are good: ${off(robbery, 'published')} and ${off(robbery, 'fair')}.`;
  $('index-many').textContent = `from ${Math.min(...many)} to ${Math.max(...many)}`;
  $('index').innerHTML = TOLD.slice(0, 2).map(([crime, title]) => `<div><h3>${title}</h3><div id="index-${crime}"></div></div>`).join('');
  const start = +rape[0].to.slice(0, 4), slot = (to) => 13 * (to.slice(0, 4) - start) + +to.slice(5, 7) - +rape[0].to.slice(5, 7), [low, high] = span20([...rape, ...robbery].flatMap((r) => [r.published, r.fair, r.now]));
  const years = [...new Set(rape.map((r) => r.to.slice(0, 4)))].map((year) => { const some = rape.filter((r) => r.to.startsWith(year)).map((r) => slot(r.to)); return [mean([some[0], some.at(-1)]), year, 1]; });
  for (const [crime, title, list] of [['rape', 'Rape', rape], ['robbery', 'Robbery', robbery]]) bars($(`index-${crime}`), { slots: slot(rape.at(-1).to) + 1, labels: [...rape.map((r) => [slot(r.to), MONTHS[r.to.slice(5, 7) - 1][0], 0]), ...years], low, high, ticks: [-0.2, -0.1, 0, 0.1],
    label: `${title}: the change from the same months of the year before in each of ${list.length} releases of the Crime Index, as published and beside the release of a year before.`,
    list: list.map((r, k) => { const last = k === list.length - 1; return { ...r, now: last ? undefined : r.now, slot: slot(r.to), tip: `${upper(until(r.to))}, ${r.many} departments. Published: ${count(r.count)}, against ${count(r.last)} (${signed(r.published)}). A year before, the index had ${count(r.then)} (${signed(r.fair)}).${last ? '' : ` The same months, as it has them now: ${signed(r.now)}.`}` }; }) });
  $('index-table').innerHTML = `<tr><th>The release of</th>${['Rape', 'Robbery'].map((title) => `<th>${title}, as published</th><th>beside the release of a year before</th><th>the same months now</th>`).join('')}</tr>`
    + rape.map((r, k) => `<tr><td>${month(r.to)}</td>${[r, robbery[k]].map((q) => `<td>${signed(q.published)}</td><td>${signed(q.fair)}</td><td>${signed(q.now)}</td>`).join('')}</tr>`).reverse().join(''); }

// --- The first half of 2026 ---

const ends = PANELS.flatMap(([crime]) => [...HALF.crimes[crime].usual, ...HALF.crimes[crime].fair]), floor = Math.min(...ends) - 3.5, ceiling = Math.max(...ends) + 3;
$('half').innerHTML = PANELS.map(([crime, title]) => `<div><h3>${title}</h3><p class="small quiet">${HALF.crimes[crime].places} places</p><div id="half-${crime}"></div></div>`).join('');
PANELS.forEach(([crime, title]) => onWidth($(`half-${crime}`), (W) => {
  const { usual, fair } = HALF.crimes[crime], H = 236, L = 44, R = 8, T = 6, B = 26, n = HALF.days.length - 1, x = (k) => L + (k / n) * (W - L - R), y = (v) => T + ((ceiling - v) / (ceiling - floor)) * (H - T - B), pc = (v) => signed(v / 100);
  const path = (list) => list.map((v, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)} ${y(v).toFixed(1)}`).join(''), at = (k, v, below, bold) => el('text', { x: x(k), y: y(v) + (below ? 20 : -10), 'text-anchor': k ? 'end' : 'start', class: `over ${bold ? 'say' : ''}` }, pc(v));
  $(`half-${crime}`).innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${title}, January to June of 2026 against 2025. The usual comparison said ${pc(usual[0])} on July 10 and says ${pc(usual[n])} now. With last year as it stood then, it was ${pc(fair[0])}, and it is ${pc(fair[n])}.">`
    + [-15, -10, -5, 0, 5].map((v) => el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: v ? 'var(--rule)' : 'var(--quiet)', 'stroke-width': v ? 1 : 1.5 }) + el('text', { x: L - 8, y: y(v) + 4.5, 'text-anchor': 'end' }, v ? signed(v / 100, 0) : '0')).join('')
    + el('path', { d: path(usual), fill: 'none', stroke: 'var(--wet)', 'stroke-width': 3, 'stroke-linejoin': 'round' }) + el('path', { d: path(fair), fill: 'none', stroke: 'var(--ink)', 'stroke-width': 3, 'stroke-linejoin': 'round' })
    + at(0, usual[0], true) + at(n, usual[n], true) + at(0, fair[0], false, true) + at(n, fair[n], false, true)
    + el('text', { x: L, y: H - 4, 'text-anchor': 'start' }, 'July 10') + el('text', { x: W - R, y: H - 4, 'text-anchor': 'end' }, long(HALF.days[n], false))
    + HALF.days.map((d, k) => el('rect', { x: x(k) - (W - L - R) / n / 2, y: T, width: (W - L - R) / n, height: H - T - B, fill: 'transparent', 'data-tip': `Read on ${long(d)}: ${pc(usual[k])} the usual way, ${pc(fair[k])} with last year as it stood then.` })).join('') + '</svg>';
}));

// --- Where it is too early today ---

const placeOf = (cell) => PLACES.find((p) => p.place === cell.place), ready = (cell) => cell.fair !== null && ['early', 'settled'].includes(cell.verdict);
const called = (cell) => ({ what: placeOf(cell).crimes[cell.crime].what ?? NAMES[cell.crime][1], where: `in ${cell.place}` });
const points = (x) => { const n = (100 * x).toFixed(1); return `${n} ${n === '1.0' ? 'point' : 'points'}`; };
const drawn = W.cells.filter(ready).flatMap((c) => [c.usual, c.fair]), LOW = Math.floor(10 * Math.min(...drawn)) / 10, HIGH = Math.ceil(10 * Math.max(...drawn)) / 10;
const across = (v) => `${((100 * (v - LOW)) / (HIGH - LOW)).toFixed(2)}%`, TENS = Array.from({ length: Math.round(10 * (HIGH - LOW)) + 1 }, (_, n) => Math.round(10 * LOW + n) / 10);
const guides = TENS.map((v) => el('line', { x1: across(v), x2: across(v), y1: 0, y2: '100%', stroke: v ? 'var(--rule)' : 'var(--quiet)', 'stroke-width': v ? 1 : 1.5 })).join('');
const lane = (c) => `<svg width="100%" height="44" aria-hidden="true">${guides}${el('line', { x1: across(c.usual), x2: across(c.fair), y1: 22, y2: 22, stroke: 'var(--wet)', 'stroke-width': 2 })}${el('rect', { x: across(c.usual), y: 13, width: 6, height: 18, transform: 'translate(-3 0)', fill: 'var(--wet)' })}${el('circle', { cx: across(c.fair), cy: 22, r: 6, fill: 'var(--ink)', stroke: 'var(--paper)', 'stroke-width': 1.5 })}</svg>`;
const NOW = yearAt(W.read)[1], YEAR = +NOW.slice(0, 4), ENDED = NOW < W.read;               // in January and February, the year that ended
const reach = (c) => (+c.to.slice(0, 4) !== YEAR ? `<span class="small quiet">in ${c.to.slice(0, 4)}</span>` : c.to < plusDays(NOW, -21) ? `<span class="small quiet">to ${long(c.to, false)}</span>` : '');
let picked = 'rape';

function watch() {
  const cells = W.cells.filter((c) => c.crime === picked).sort((a, b) => ready(b) - ready(a) || (b.fair - b.usual) - (a.fair - a.usual)), good = cells.filter(ready), plain = NAMES[picked][1];
  const turned = good.filter((c) => c.usual < 0 && c.fair > 0).length, gap = good.reduce((s, c) => s + c.fair - c.usual, 0) / good.length;
  $('watch-says').textContent = gap < 0.01 ? `For ${plain} the two ways agree: on average they are ${points(gap)} apart, so the usual comparison can be printed.`
    : `On average, the two ways are ${points(gap)} apart.${turned ? ` In ${turned} of the ${good.length} places, the usual one says that ${plain} fell in ${YEAR}, and with ${YEAR - 1} as it stood then, they did not.` : ''}`;
  $('watch').innerHTML = `<thead><tr><th scope="col">${ENDED ? `The whole of ${YEAR}` : 'This year so far'}</th><th scope="col" class="lane"><svg width="100%" height="18" aria-hidden="true">${TENS.map((v) => el('text', { x: across(v), y: 13, 'text-anchor': 'middle' }, v ? signed(v, 0) : '0')).join('')}</svg></th><th scope="col">Usual</th><th scope="col">As it stood</th></tr></thead><tbody>${cells.map((c) => `<tr><th scope="row"><button type="button" aria-expanded="false" data-cell="${W.cells.indexOf(c)}">${c.place}</button>${reach(c)}</th>${ready(c)
    ? `<td class="lane">${lane(c)}</td><td class="quiet">${signed(c.usual)}</td><td><b>${signed(c.fair)}</b></td>` : `<td colspan="3" class="small quiet none">${c.verdict === 'few' ? `Too few cases to compare: ${count(c.now)} in ${c.to.slice(0, 4)} and ${count(c.last)} in ${c.to.slice(0, 4) - 1}` : 'These data cannot tell yet'}</td>`}</tr>`).join('')}</tbody>`;
  for (const b of document.querySelectorAll('[data-crime]')) b.setAttribute('aria-pressed', b.dataset.crime === picked);
  tell($('watch').querySelector('button'));
}

/** Opens a row: the sentence that can be printed, and why. */
function tell(button) {
  const shut = button.getAttribute('aria-expanded') === 'true';
  $('watch').querySelector('.told')?.remove();
  $('watch').querySelector('[aria-expanded=true]')?.setAttribute('aria-expanded', 'false');
  if (shut) return;
  const c = W.cells[button.dataset.cell], links = placeOf(c).links;
  button.setAttribute('aria-expanded', 'true');
  button.closest('tr').insertAdjacentHTML('afterend', `<tr class="told"><td colspan="4">${story({ ...c, lastThen: c.then, fair: c.fair ?? NaN, past: [], added: c.added ?? [] }, { ...called(c), from: `${c.to.slice(0, 4)}-01-01`, to: c.to, asOf: c.asOf, off: c.off === null ? null : [c.off, c.offFair] })}
    <p class="small quiet foot"><button type="button" class="again" data-again="${button.dataset.cell}">Ask the portal again now</button><span>From ${links.map((link, n) => `<a href="${link}">${n ? `and ${n + 1}` : new URL(link).hostname}</a>`).join(' ')}</span></p></td></tr>`);
}
$('watch').addEventListener('click', (e) => {
  const { cell, again } = e.target.dataset;
  if (cell !== undefined) tell(e.target);
  if (again === undefined) return;
  const c = W.cells[again], p = placeOf(c);
  $('link').value = p.links.join(' ');
  $('open-data').scrollIntoView();
  read($('link').value, { ...p, ...called(c), words: p.crimes[c.crime].words }, true).then(() => $('answer').scrollIntoView({ block: 'nearest' }));
});
document.querySelector('.kinds').addEventListener('click', (e) => { if (e.target.dataset.crime) { picked = e.target.dataset.crime; watch(); } });
$('watch-when').textContent = `Read on ${long(W.read)}.${W.silent.length ? ` ${W.silent.join(' and ')} did not answer that day.` : ''}`;

// --- What the police had printed a year before ---

const GREW = [['rape', 'Rape'], ['aggravated assault', 'Aggravated assault'], ['burglary', 'Burglary'], ['robbery', 'Robbery'], ['total', 'All in the report']].filter(([crime]) => P.summary[crime]);
$('printed-many').textContent = `${count(P.reports)} old reports of ${new Set(P.places.map((p) => p.name)).size} departments`;
{ const r = P.summary.rape, b = P.summary.robbery;
  $('printed-says').textContent = `In ${r.up} of ${r.years} comparisons, the count of rapes was higher when the same police printed it again a year later: ${size(r.grew)}% higher, on average over all of them. As printed, rapes were ${r.printed < 0 ? 'down' : 'up'} ${size(r.printed)}%. Beside what the same police had printed a year before, they were ${r.same_age < 0 ? 'down' : 'up'} ${size(r.same_age)}%. The count of robberies grew ${size(b.grew)}%, so there the printed change can be trusted.`; }
onWidth($('grew'), (W) => {
  const side = W < 640 ? 0 : 200, row = side ? 58 : 82, H = row * GREW.length + 26, low = -0.2, high = 0.26, x = (v) => side + 10 + ((Math.max(low, Math.min(high, v)) - low) / (high - low)) * (W - side - 24);
  $('grew').innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="How much the count of a year had grown when the same department printed it again a year later, by crime. ${GREW.map(([crime, title]) => `${title}: ${signed(P.summary[crime].grew)} on average`).join('. ')}.">`
    + [-0.2, -0.1, 0, 0.1, 0.2].map((v) => el('line', { x1: x(v), x2: x(v), y1: 0, y2: H - 24, stroke: v ? 'var(--rule)' : 'var(--quiet)', 'stroke-width': v ? 1 : 1.5 }) + el('text', { x: x(v), y: H - 4, 'text-anchor': 'middle' }, v ? signed(v, 0) : '0')).join('')
    + GREW.map(([crime, title], k) => {
      const middle = row * k + (side ? row / 2 : row / 2 + 12), placed = [], levels = [0, 1, -1, 2, -2, 3, -3, 4, -4];
      const dots = P.grew[crime].slice().sort((a, b) => a[2] - b[2]).map(([place, year, grew, printed, same]) => {
        const level = levels.find((l) => !placed.some((q) => q[1] === l && Math.abs(q[0] - x(grew)) < 7.6)) ?? 0, wrong = printed < 0 && same >= 0;
        placed.push([x(grew), level]);
        return el('circle', { cx: x(grew), cy: middle + level * 6.4, r: 3.9, fill: wrong ? 'var(--ink)' : 'var(--paper)', 'fill-opacity': wrong ? 1 : 0.4, stroke: 'var(--ink)', 'stroke-width': 1.3, 'data-tip': `${place}, ${year}. The count of the year before had moved ${signed(grew)} when it was printed again. As printed, the change of the year was ${signed(printed)}. Beside its own report of a year before, it was ${signed(same)}.` });
      }).join('');
      const label = `${title} <tspan style="font-weight:500;fill:var(--quiet)">${signed(P.summary[crime].grew)}</tspan>`;
      return el('text', { x: 0, y: side ? middle + 5 : row * k + 13, class: 'say over' }, label) + dots;
    }).join('') + '</svg>';
});

const cut = ({ what, to, now, last }) => { const x = now / last - 1; return `${upper(what)} are ${Math.abs(x) < 0.0005 ? 'the same as in' : `${x > 0 ? 'up' : 'down'} ${size(x)}% from`} ${to.slice(0, 4) - 1}.`; };
const proof = (good, bad = '', from = '', link = '') => `<div class="proof">${bad ? `<p class="cut"><s>${escape(bad)}</s></p>` : ''}<p class="sentence">${escape(good)}</p>${from && `<p class="from">${from}</p>`}<div class="both"><button type="button" class="copy">Copy it</button>${link && `<button type="button" class="copy" data-copy="${escape(link)}">Copy a link to this</button>`}</div></div>`;
const ask = (r, found) => `<div class="ask-them"><h4>Ask them before it runs</h4><p class="sentence">${escape(question(r))}</p><button type="button" class="copy">Copy the question</button>${r.then == null || r.leapt ? '' : `<p class="after">${answers(r, found)} <a href="#record">How we know</a>.</p>`}</div>`;

/** What only this department's answer needs: pieces of text, some of them with a link. */
const told = (pieces) => (pieces ? `<p class="text">${pieces.map(([text, link]) => (link ? `<a href="${escape(link)}">${escape(text)}</a>` : escape(text))).join('')}</p>` : '');
const SAME = 'The two counts can be compared only if the department counts the same thing in both reports.';
const SMALL = `With fewer than ${FEW} cases, a few more or a few less can change the story. Give the counts, and let the reader see how small they are.`;
const chance = (now, then, last = then) => `<p class="text">${byChance(luck(now, then), now / then - 1, Math.abs(now / last - now / then) < 0.01 ? null : { x: now / last - 1, far: luck(now, last) })}</p>`;

// --- One department ---

const STATES = Object.fromEntries('AL Alabama,AK Alaska,AZ Arizona,AR Arkansas,CA California,CO Colorado,CT Connecticut,DE Delaware,DC Washington, D.C.,FL Florida,GA Georgia,HI Hawaii,ID Idaho,IL Illinois,IN Indiana,IA Iowa,KS Kansas,KY Kentucky,LA Louisiana,ME Maine,MD Maryland,MA Massachusetts,MI Michigan,MN Minnesota,MS Mississippi,MO Missouri,MT Montana,NE Nebraska,NV Nevada,NH New Hampshire,NJ New Jersey,NM New Mexico,NY New York,NC North Carolina,ND North Dakota,OH Ohio,OK Oklahoma,OR Oregon,PA Pennsylvania,RI Rhode Island,SC South Carolina,SD South Dakota,TN Tennessee,TX Texas,UT Utah,VT Vermont,VA Virginia,WA Washington,WV West Virginia,WI Wisconsin,WY Wyoming'.split(/,(?=[A-Z]{2} )/).map((s) => [s.slice(0, 2), s.slice(3)]));
const SUMS = { violent: ['murder', 'rape', 'robbery', 'aggravated assault'], property: ['burglary', 'larceny', 'car theft'] }, INDEX = 'https://crimeindex.org/download';

/** The violent crimes and the property crimes, added up from the seven counts of the index. */
function added(crimes) {
  const sums = Object.entries(SUMS).filter(([, parts]) => parts.every((c) => crimes[c])).map(([sum, parts]) => [sum, (parts.every((c) => kept(crimes[c])) ? [0, 1, 2] : [0, 1]).map((k) => parts.reduce((s, c) => s + crimes[c][k], 0))]);
  return { ...crimes, ...Object.fromEntries(sums) };
}

// All that there is of each department: its own reports if the last one that can be compared is not old, what it sends to the national survey, and what the Crime Index has of it.
const fresh = plusDays(N.surveys.at(-1).through, -190), FROM = { own: 'Their own report', survey: 'The national survey', index: 'The Crime Index' };
const COUNTED = [
  ...P.places.filter((p) => p.through > fresh && Object.values(p.crimes).some(kept)).map((p) => ({ ...p, by: 'own', why: p.why ?? `Where a cell is empty, the report of a year earlier was not found${p.jumped.length ? ', or the count of the year before jumped from one report to the next, as it does when a department changes what it counts' : ''}.` })),
  ...N.places.map((p) => ({ ...p, by: 'survey', why: 'Where a cell is empty, the survey of a year earlier has no cases to compare with.' })),
  ...X.places.map((p) => ({ ...p, by: 'index', who: `the ${p.name} ${p.sheriff ? 'sheriff' : 'police'}`, crimes: added(p.crimes), report: INDEX, before: [[`${p.through.slice(0, 4) - 1}${p.through.slice(4)}`, INDEX]], why: 'Where a cell is empty, the index had no count a year earlier, or it is too far from the one of today for late cases.' })),
];
const DEPARTMENTS = {};                                  // state, name: what there is of it. In the first half of a year, two from each source, with the new year before the one that ended
for (const p of COUNTED) ((DEPARTMENTS[p.state] ??= {})[p.name] ??= []).push(p);
const chosen = () => DEPARTMENTS[$('state').value][$('department').value];
const able = (p) => { const all = Object.entries(p.crimes), good = all.filter(([, v]) => kept(v)); return (good.length ? good : all).map(([c]) => c); };          // the crimes to pick from: those that can be compared or, if none can, all of them
const jumps = (p) => Object.entries(p.moved ?? {}).map(([crime, [then, whole, fbi]]) => ({ crime, what: THEM[crime], to: p.through, last: p.crimes[crime][1], then, whole, fbi, by: p.by, leapt: true }));   // the counts of last year that are too far from what they were
let shown;                                               // whose counts are on the page, and of what year

function beside() {
  const crime = $('printed-crime').value, p = shown, { by } = p, rows = Object.entries(p.crimes), [now, last, then, ...from] = p.crimes[crime], year = +p.through.slice(0, 4);
  const what = p.calls?.[crime] ?? THEM[crime], few = (c) => Math.min(...c.slice(0, 3)) < FEW, between = from.length > 1, near = from.length === 1 && from[0].slice(5) !== p.through.slice(5), a = now / last - 1, b = now / then - 1;
  const about = between || near, r = { who: p.who, what, to: p.through, now, last, then, about, by, old: about ? later(p, crime) : null, habit: crime === 'rape' ? p.habit : undefined };
  const found = alike(R, { ...r, crime }), change = better(found) === 'first', link = `${location.origin}${location.pathname}${linkOf(p, crime)}`;
  const [here, before, as] = { own: ['as printed now', 'as printed a year earlier', 'printed'], survey: ['in this survey', 'in the survey of a year earlier', 'published'], index: ['in this release', 'in the release of a year earlier', 'published'] }[by];
  const head = [year, `${year - 1}, ${here}`, `${year - 1}, ${before}`, `Change, as ${as}`, 'Change from the count of a year earlier'];
  const cells = rows.map(([c, v]) => `<tr${c === crime ? ' class="on"' : ''}><td>${upper(p.calls?.[c] ?? THEM[c])}</td><td>${count(v[0])}</td><td>${count(v[1])}</td><td>${kept(v) ? count(Math.round(v[2])) : p.moved?.[c] ? count(p.moved[c][0]) : ''}</td>${kept(v) && !few(v) ? `<td class="quiet">${signed(v[0] / v[1] - 1)}</td><td><b>${signed(v[0] / v[2] - 1)}</b></td>` : `<td colspan="2" class="quiet small">${kept(v) ? 'too few cases' : 'not comparable'}</td>`}</tr>`).join('');
  const papers = { own: () => { const read = [[p.through, p.report], ...p.before].map(([d, link]) => `<a href="${escape(link)}">${long(d)}</a>`);
      return `the report${read.length > 1 ? 's' : ''} of ${read.length > 1 ? `${read.slice(0, -1).join(', ')} and ` : ''}${read.at(-1)}`; },
    survey: () => { const ends = p.moved?.[crime]?.[1] ? ` and in the one for <a href="${escape(p.whole)}">all of ${year - 1}</a>` : ''; return `the national survey of <a href="${escape(p.report)}">${long(p.through)}</a>${ends ? ',' : ' and'} in the one of <a href="${escape(p.before[0][1])}">${long(p.before[0][0])}</a>${ends}`; },
    index: () => `the Crime Index of ${month(p.through)} and in the one of ${month(p.before[0][0])}, which are both <a href="${INDEX}">on its page</a>` }[by]();
  const note = between || near ? `No report was found for the same day of ${year - 1}, so that count ${between ? 'is the point between the ones of two days' : 'was adjusted in proportion to the days'}.` : by === 'index' ? `The index gets these counts from ${{ state: 'the state', FBI: 'the FBI' }[p.source] ?? 'the department'}, and it says that the last months are preliminary.` : '';
  const can = kept(p.crimes[crime]), apart = Math.abs(a - b) >= 0.01, far = jumps(p), jump = far.find((j) => j.crime === crime), why = far.length ? leap(can ? far : far.slice(0, 1)) : rows.some(([, v]) => !kept(v)) ? p.why : '';
  // The same crime in the other sources of the same year: one that can be compared, or one whose count of last year jumped.
  const go = (q, text) => `<a href="${linkOf(q, crime)}">${text}</a>`, others = chosen().filter((q) => q !== p && q.by !== by && +q.through.slice(0, 4) === year);
  const good = others.find((q) => kept(q.crimes[crime])), worse = others.find((q) => q.moved?.[crime]), the = (q) => FROM[q.by].replace(/^T/, 't');
  const instead = good ? `<p class="text">${FROM[good.by]} has counts of ${what} that can be compared. ${go(good, 'See them')}.</p>` : '';
  const careful = worse ? `<p class="text">Careful with the ${what} in ${the(worse)}: the ${year - 1} count was ${count(worse.moved[crime][0])} a year earlier and now it is ${count(worse.crimes[crime][1])}. ${go(worse, 'See what to ask')}.</p>` : '';
  $('beside').innerHTML = (jump ? `${proof(alone(r), cut(r), `Check it in ${papers}.`, link)}<div class="why"><p class="text"><b>Print the count, and leave the change out until they explain it.</b> ${leap([jump])}</p>${instead}</div>${ask({ ...r, ...jump })}`
      : !can ? `<p class="text" style="margin-top:22px"><b>These counts cannot be compared.</b> ${why}</p>${instead}` : few([now, last, then]) ? `${proof(both(r), '', `Check it in ${papers}.`, link)}<div class="why"><p class="text">${SMALL}</p>${told(p.tells?.all)}${careful}</div>`
      : `${proof(apart && !change ? asTwo(r) : sideBySide(r), apart && change ? cut(r) : '', `Check it in ${papers}.`, link)}<div class="why">${p.ago?.[crime] ? `<p class="text">${ended({ ...r, ago: p.ago[crime], too: apart })}${apart && last > then && r.habit !== undefined ? ` ${habitual(r)}` : ''}</p>` : ''}${told(p.tells?.[crime])}${apart && !change ? chance(now, last) : chance(now, then, last)}${told(p.tells?.all)}${careful}</div>${apart ? ask(r, found) : ''}`)
    + (p.keeps ? `<p class="text" style="margin-top:18px">This department already does it: it prints the ${year - 1} count as it stood then, so its change can be printed as it is.</p>` : '')
    + `<div class="scroll"><table><tr><th>January 1 to ${long(p.through, false)}</th>${head.map((h) => `<th>${h}</th>`).join('')}</tr>${cells}</table></div><p class="text small quiet" style="margin-top:14px">${[can || jump ? '' : `These counts are in ${papers}.`, note, can ? why : ''].filter(Boolean).join(' ')}</p>`;
}

{ const states = Object.keys(DEPARTMENTS), all = states.flatMap((s) => Object.values(DEPARTMENTS[s])), good = all.filter((some) => some.some((p) => Object.values(p.crimes).some(kept))), of = (source) => all.filter((some) => some.some((p) => p.by === source)).length;
  $('report-many').textContent = `There are ${all.length} departments here, in ${states.filter((s) => s !== 'DC').length} states and Washington, D.C., and ${good.length === all.length ? 'all' : good.length} of them can be compared with what they had counted a year earlier. The counts come from their own reports (${of('own')}), from the national survey of police chiefs (${of('survey')}) and from the Crime Index, formerly the Real-Time Crime Index (${of('index')}).`; }

// A link can open one department and one crime: #oakland-ca-total. It can also ask for the counts of one source and of one year while they are here: #dallas-tx-rape-survey-2026.
// The first links were longer, and they still work: ?city=Oakland&crime=total#report, with &state=CA, &from=survey and &year=2026.
const linked = new URLSearchParams(location.search), DEFAULT = ['CA', 'Los Angeles'];
/** The same answer in the words of the long links. */
function follow(hash) {
  const link = readLink(decodeURIComponent(hash)), name = link && DEPARTMENTS[link.state] && link.named(Object.keys(DEPARTMENTS[link.state]));
  if (name) for (const [key, value] of Object.entries({ city: name, state: link.state, crime: link.crime, from: link.from, year: link.year })) if (value) linked.set(key, value); else linked.delete(key);
  return Boolean(name);
}
const direct = follow(location.hash);
const asked = Object.keys(DEPARTMENTS).filter((s) => !linked.get('state') || s === linked.get('state').toUpperCase()).map((s) => [s, linked.get('city')]).find(([s, name]) => DEPARTMENTS[s][name]), [home, town] = asked ?? DEFAULT;
if (linked.get('city') && !asked) $('report-many').insertAdjacentHTML('beforebegin', `<p class="text" style="font-weight:600">${escape(linked.get('city'))} is not here now. You can type its numbers in the box below.</p>`);
let wanted = linked.get('crime') ?? 'rape';
function towns(name, from, year) { const list = Object.keys(DEPARTMENTS[$('state').value]).sort(); options($('department'), list.map((v) => [v, v]), list.includes(name) ? name : list[0]); pick(from, year); }
/** The counts of one source and one year: those that are asked for or, if there are none, the first ones that can be compared for the crime that the reader wants. */
function pick(from, year) {
  const all = Object.keys(FROM).map((source) => chosen().filter((q) => q.by === source)).filter((years) => years.length);
  const years = all.find(([q]) => q.by === from) ?? all.find((some) => some.some((q) => able(q).includes(wanted))) ?? all[0];
  shown = years.find((q) => q.through.slice(0, 4) === year) ?? first(years, wanted);
  const each = all.map((some) => (some === years ? shown : first(some, wanted))), many = new Set(each.map((q) => q.through.slice(0, 4))).size > 1, good = able(shown), list = Object.keys(shown.crimes).filter((c) => good.includes(c) || shown.moved?.[c]);
  $('sources').innerHTML = each.map((q) => el('button', { type: 'button', 'data-by': q.by, 'aria-pressed': q === shown }, `${FROM[q.by]}, to ${long(q.through, many)}`)).join('');
  $('years').innerHTML = years.length > 1 ? [...years].reverse().map((q, k) => el('button', { type: 'button', 'data-year': q.through.slice(0, 4), 'aria-pressed': q === shown }, `${q.through.slice(0, 4)}${k ? ' so far' : ''}, to ${long(q.through, false)}`)).join('') : '';
  options($('printed-crime'), list.map((c) => [c, upper(THEM[c])]), list.includes(wanted) ? wanted : list[0]);
  beside();
}
options($('state'), Object.keys(DEPARTMENTS).map((s) => [s, STATES[s]]).sort((a, b) => (a[1] < b[1] ? -1 : 1)), home);
towns(town, linked.get('from'), linked.get('year'));
/** The address says what is on the page, so it can be sent to an editor. */
const address = () => history.replaceState(null, '', linkOf(shown, $('printed-crime').value));
$('state').addEventListener('change', () => { towns(); address(); });
$('department').addEventListener('change', () => { pick(); address(); });
addEventListener('hashchange', () => {
  if (!follow(location.hash)) return;
  wanted = linked.get('crime');
  $('state').value = linked.get('state');
  towns(linked.get('city'), linked.get('from'), linked.get('year'));
  $('report').scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth' });
});
for (const id of ['sources', 'years']) $(id).addEventListener('click', ({ target: { dataset } }) => { if (dataset.by || dataset.year) { pick(dataset.by ?? shown.by, dataset.year); address(); $(id).querySelector('[aria-pressed=true]').focus(); } });
$('printed-crime').addEventListener('change', () => { wanted = $('printed-crime').value; beside(); address(); });

// --- Which drops hold up ---

{ const all = Object.values(DEPARTMENTS).flatMap((towns) => Object.values(towns)), sources = all.map((some) => Object.keys(FROM).map((by) => some.filter((p) => p.by === by)).filter((years) => years.length));
  const those = (crime) => sources.map((list) => list.map((years) => first(years, crime))), each = ['rape', 'murder', 'larceny', 'aggravated assault', 'burglary', 'car theft', 'robbery'].map((crime) => ({ crime, ...drops(those(crime), crime) }));
  const ago = (crime) => faded(those(crime), crime), share = (t) => t.gone.length / Math.max(1, t.down.length), part = (kind, n) => (n ? `<i class="${kind}" style="flex:${n}"></i>` : ''), lost = (list) => `<b>${gone(list).length}</b> of ${list.length}`;
  [...holding(each), lastYear(ago('rape'), together(SIX.map(ago)))].forEach((text, k) => { $(`drops-${k}`).textContent = text; });
  $('stack').innerHTML = `<thead><tr><th scope="col">Drops in</th><th class="lane"></th><th scope="col">Not there</th><th scope="col" class="h">Over half is not there</th><th scope="col">Not there, of the drops of 5% or more</th></tr></thead><tbody>${each.sort((a, b) => share(b) - share(a)).map(({ crime, down, half }) => `<tr><th scope="row">${upper(THEM[crime])}</th><td class="lane"><div class="stack" aria-hidden="true">${part('g', gone(down).length)}${part('h', half.length)}${part('w', down.length - gone(down).length - half.length)}</div></td><td>${lost(down)}</td><td class="h">${half.length}</td><td>${lost(far(down))}</td></tr>`).join('')}</tbody>`;
  const every = each.flatMap(({ crime, gone: some }) => some.sort((a, b) => b.now - a.now).map((r) => ({ ...r, crime })));
  $('gone-many').textContent = `The ${every.length} drops that are not there, small and large`;
  $('gone').innerHTML = `<tr><th>Department</th><th>Crime</th><th>From January 1 to</th><th>This year</th><th>Last year, as counted now</th><th>Last year, as counted a year earlier</th><th>Change, as published</th><th>Change from the first count</th></tr>${every.map(({ p, crime, now, last, then, usual, fair }) => `<tr><td><a href="${linkOf(p, crime)}">${p.name}, ${p.state}</a></td><td>${upper(THEM[crime])}</td><td>${long(p.through)}</td><td>${count(now)}</td><td>${count(last)}</td><td>${count(Math.round(then))}</td><td class="quiet">${signed(usual)}</td><td><b>${signed(fair)}</b></td></tr>`).join('')}`; }

// --- How often this is right ---

{ const { texts, rows } = tried(R);
  texts.forEach((text, k) => { $(`record-${k}`).textContent = text; });
  $('record-table').innerHTML = `<tr><th>Times that the first count was better</th><th>Their own reports</th><th>The national survey</th><th>The Crime Index</th></tr>${rows.map(([name, ...cells]) => `<tr><td>${name}</td>${cells.map(([won, of]) => `<td><b>${count(won)}</b> of ${count(of)}</td>`).join('')}</tr>`).join('')}`; }

// --- The numbers of a report, typed by hand ---

options($('typed-crime'), Object.keys(P.grew).map((c) => [c, upper(THEM[c])]), 'rape');
$('typed-to').value = yearAt(iso(Date.now()))[1];
/** Each count is asked for by its year, so that nobody has to think which one is this year in January. */
const nameYears = () => { const year = +$('typed-to').value.slice(0, 4); if (year > 1900) for (const node of document.querySelectorAll('[data-year-of]')) node.textContent = year - node.dataset.yearOf; };
nameYears();
$('typed-to').addEventListener('input', nameYears);
const number = (id) => { const text = $(id).value.replace(/[,. ]/g, ''); return text === '' ? null : /^[0-9]+$/.test(text) ? +text : NaN; };

/** How much the count of last year had grown when it was counted again a year later: in the national survey for the same part of the year or, for the crimes that it does not have, in the old reports. */
function known(crime, to) {
  const quarter = Math.ceil(to.slice(5, 7) / 3) - 1;
  return N.grew[crime] ? { grew: N.grew[crime][quarter].map((g) => g / 1000), departments: N.departments[crime][quarter], dates: part(to) } : { grew: P.grew[crime].map((g) => g[2]), departments: P.summary[crime].departments };
}

$('typed').addEventListener('submit', (e) => {
  e.preventDefault();
  const crime = $('typed-crime').value, now = number('typed-now'), last = number('typed-last'), then = number('typed-then'), wrong = [now, last, then].some(Number.isNaN);
  $('typed-error').hidden = !wrong;
  if (wrong) { $('typed-error').textContent = 'Write each count with digits only.'; $('typed-answer').innerHTML = ''; return; }
  const r = { who: $('typed-who').value.trim() || 'the police', what: THEM[crime], to: $('typed-to').value, now, last, then }, before = known(crime, r.to), found = then === null ? null : alike(R, { ...r, crime }), c = typed(r, before.grew, better(found)), old = past(c, { ...r, ...before });
  const line = (text) => `<p class="text">${text}</p>`, until = 'Until you have the report of a year earlier, print the count and no percentage.';
  const change = proof(c.small ? both(r) : asPrinted(r));
  const parts = {
    few: () => [proof(both(r)), line(SMALL)],
    agree: () => [change, line(`The ${r.to.slice(0, 4) - 1} count is about the same as when they first printed it, so the two can be compared.`) + chance(now, then)],
    differ: () => [proof(sideBySide(r), cut(r)), chance(now, then, last) + line(SAME) + ask(r, found)],
    two: () => [proof(asTwo(r)), chance(now, last) + line(SAME) + ask(r, found)],
    early: () => [proof(alone(r), cut(r)), line(`${old} ${until}`) + ask(r)],
    less: () => [proof(alone(r), cut(r)), line(`${old} ${until}`) + (c.small ? chance(now, last) : '') + ask(r)],
    more: () => [change, line(old) + chance(now, last) + ask(r)],
    print: () => [change, line(old) + chance(now, last)],
  }[c.verdict]();
  $('typed-answer').innerHTML = `<p class="verdict">${title(c)}</p>${parts[0]}<div class="why">${parts[1]}</div>`;
});

// --- The check ---

const TRIES = [
  ['Rape in New York', 'https://data.cityofnewyork.us/d/5uac-w243 https://data.cityofnewyork.us/d/qgea-i56i', { words: 'rape', what: 'rapes', where: 'in New York' }],
  ['Sexual assault in Chicago', 'https://data.cityofchicago.org/d/ijzp-q8t2', { words: 'sexual assault', what: 'sexual assaults', where: 'in Chicago' }],
  ['Fraud in Seattle', 'https://cos-data.seattle.gov/d/tazs-3rd5', { words: 'fraud, identity theft, swindle, impersonation', what: 'fraud cases', where: 'in Seattle' }],
  ['Fraud in Minneapolis', 'https://opendata.minneapolismn.gov/datasets/cityoflakes::crime-data/about', { words: 'fraud, identity theft, swindle, impersonation', what: 'fraud cases', where: 'in Minneapolis' }],
  ['Robbery in Austin', 'https://datahub.austintexas.gov/d/fdj4-gpfu', { words: 'robbery', what: 'robberies', where: 'in Austin' }],
  ['Drivers in crashes in Montgomery County, Maryland', 'https://data.montgomerycountymd.gov/d/mmzv-x632', { kind: '', words: '', what: 'drivers in crashes', where: 'in Montgomery County' }],
];
$('tries').innerHTML = `<span class="small quiet">Or try</span>${TRIES.map(([text], n) => `<button type="button" data-try="${n}">${text}</button>`).join('')}`;

let source = null, turn = 0;
const words = () => $('words').value.split(',').map((w) => w.trim()).filter(Boolean);
const fail = (text) => { $('error').textContent = text; $('error').hidden = !text; };
const busy = (on, text = '') => { document.querySelectorAll('.check button').forEach((b) => { b.disabled = on; }); if (on) $('answer').innerHTML = `<p class="quiet">${text}</p>`; };
const explain = (e) => (e instanceof TypeError ? 'The portal did not answer. If it is not on Socrata or ArcGIS, download the table as a CSV and open it here.' : /429/.test(e.message) ? `${e.message}: it has had too many questions. Wait a minute and try again.` : /40[13]|49[89]/.test(e.message) ? `${e.message}: it does not let other pages read it. Download the table as a CSV and open it here.` : /404/.test(e.message) ? `${e.message}: it has no data set with that link.` : `${e.message}.`);

function fields(dates, texts, picked, more) {
  options($('happened'), dates.map((c) => [c.field, c.name]), more.happened ?? picked.happened);
  options($('reported'), dates.map((c) => [c.field, c.name]).concat(source.data?.portal.enters ? [[ENTERED, 'The day the row entered the portal']] : []), more.reported ?? picked.reported);
  options($('kind'), [['', 'All the cases']].concat(texts.map((c) => [c.field, c.name])), more.kind ?? picked.kind ?? '');
  for (const key of ['words', 'what', 'where']) $(key).value = more[key] ?? '';
  $('columns').hidden = false;
}

function tableSpan() {
  const { header, body } = source.table, today = iso(Date.now());
  const all = (field) => { const n = header.indexOf(field); return body.map((r) => day(r[n])).filter((d) => d && d <= today); };
  const last = (list) => list.reduce((a, b) => (b > a ? b : a), ''), reported = all($('reported').value), happened = all($('happened').value);
  if (!reported.length || !happened.length) throw new Error('Those columns have no dates');
  return { reading: plusDays(last(reported), 1), lastCase: last(happened), first: reported.reduce((a, b) => (b < a ? b : a)) };
}

/** From January 1 to the last day with cases, or the whole year that ended. */
async function dates() {
  const s = source.data ? await span(source.data, $('happened').value, $('reported').value) : tableSpan();
  source.span = s;
  [$('from').value, $('to').value] = yearAt(s.lastCase < s.reading ? s.lastCase : plusDays(s.reading, -1));
}

async function match() {
  const list = words();
  $('caught').textContent = '';
  if (!$('kind').value || !source?.data) return;
  const rows = await caught(source.data, $('kind').value, list);
  $('caught').textContent = rows.length ? `${list.length ? 'It counts' : 'It has'} ${rows.slice(0, 12).map(([v, n]) => `${v} (${count(n)})`).join(', ')}${rows.length > 12 ? '…' : '.'}` : 'No case has those words.';
}

async function read(link, more = {}, run = false) {
  const mine = ++turn;
  fail(''); $('columns').hidden = true; busy(true, 'Reading the columns…');
  try {
    source = { data: await open(link), years: more.years };
    const names = source.data.sets.map((s) => `<b>${escape(s.name)}</b>`);
    $('found').innerHTML = `${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]}, on ${escape(source.data.domain)}. ${more.happened ? 'These are the columns that the table above uses.' : 'These columns are a guess: change them if they are wrong.'}`;
    fields(source.data.dates, source.data.texts, source.data.guess, more);
    await dates();
    $('answer').innerHTML = '';
    await (run ? answer() : match());
  } catch (e) { $('answer').innerHTML = ''; fail(explain(e)); } finally { if (mine === turn) busy(false); }
}

async function answer() {
  busy(true, 'The portal is counting. In the largest cities it takes half a minute…');
  try {
    const o = { happened: $('happened').value, reported: $('reported').value, kind: $('kind').value, words: words(), from: $('from').value, to: $('to').value, years: source.years };
    if (!(o.from <= o.to)) throw new Error('The first day comes after the last one');
    if (o.happened === o.reported) throw new Error('The two dates are the same column');
    const [lists] = await Promise.all([source.data ? periods(source.data, o) : fromTable(source.table, o), match().catch(() => {})]);
    result(check(lists, source.span.reading, plusDays(source.span.first, 30), o.from), o);
  } catch (e) { $('answer').innerHTML = ''; fail(explain(e)); } finally { busy(false); }
}

function result(c, o) {
  if (c.verdict === 'unknown' && source.data && source.span.first.slice(5) < '01-10') c.verdict = 'alone';          // a file that begins on January 1
  const tried = c.past.filter((p) => !Number.isNaN(p.fair)), mean = (key) => tried.reduce((s, p) => s + Math.abs(p[key] - p.now), 0) / tried.length;
  $('answer').innerHTML = story(c, { ...o, what: $('what').value.trim() || 'cases', where: $('where').value.trim(), asOf: plusDays(source.span.reading, -1), first: c.start > plusDays(source.span.first, 30) ? c.start : source.span.first, off: tried.length > 1 ? [mean('read'), mean('fair')] : null });
}

/** What the numbers of a check say, for a person who has to write them. */
function story(c, o) {
  const { what } = o, them = `${what}${o.where ? ` ${o.where}` : ''}`, They = them[0].toUpperCase() + them.slice(1), year = o.to.slice(0, 4), before = String(+year - 1);
  const whole = o.from === `${year}-01-01` && o.to === `${year}-12-31`, asOf = long(o.asOf), inside = whole ? `in ${year}` : `from ${long(o.from, o.from.slice(0, 4) !== year)} to ${long(o.to)}`;
  const usual = `${They} ${moved(c.usual)} ${inside}, compared with ${whole ? before : `the same dates of ${before}`}.`;
  const kept = !Number.isNaN(c.fair), alike = Math.abs(c.fair) < c.chance, versus = alike ? 'the two are about the same' : `${year} is ${c.fair > 0 ? 'up' : 'down'} ${size(c.fair)}%`;
  const added = c.added.map(([d, n]) => `${count(n)} on ${long(d)}`).join(' and ');
  const fair = `As of ${asOf}, there were ${count(c.now)} ${them} on record for ${whole ? year : `${long(o.from, false)} to ${long(o.to, false)}`}. A year earlier there were ${count(c.lastThen)} for ${whole ? before : 'the same dates'}${added ? `, counting the old cases that were added to the record all at once (${added})` : ''}, so ${versus}. More reports are still coming in for both years.`;
  const arrived = (digits) => `${(100 * c.arrived).toFixed(digits)}%`, line = (text) => `<p class="text">${text}</p>`;
  const luck = kept ? line(byChance(c.chance, c.fair)) : '';
  const missed = o.off ? line(`In the years before, the usual comparison ended ${(100 * o.off[0]).toFixed(1)} points away from what the data say now, on average. With last year as it stood then, it was ${(100 * o.off[1]).toFixed(1)}.`) : '';
  const bulk = added ? line(`This portal took in old cases of several years at once: ${added}, from ${whole ? before : `the same dates of ${before}`}. That is a change in the records and not people who reported late, so here they count from the first day.`) : '';
  const history = c.past.length ? `<div class="scroll"><table><tr><th>On the same day of</th><th>You would have printed</th><th>With last year as it stood then</th><th>The data say now</th></tr>${c.past.map((p) => `<tr><td>${+year - p.back}</td><td>${signed(p.read)}</td><td>${Number.isNaN(p.fair) ? 'not kept' : signed(p.fair)}</td><td>${signed(p.now)}</td></tr>`).join('')}</table></div>` : '';
  const steady = `As of ${asOf}, there were ${count(c.now)} ${them} on record for ${whole ? year : `${long(o.from, false)} to ${long(o.to, false)}`}, about the same as the ${count(c.last)} ${whole ? `of ${before}` : `for the same dates of ${before}`}.`;
  const parts = {
    early: () => ['Too early to say', kept ? proof(fair, usual) : '', line(`On this day of past years, only ${arrived(0)} of the cases that are now on record had come in. ${kept ? 'The year before has had twelve more months.' : 'The portal did not keep last year’s count as it stood then, so give the count and no comparison.'}`) + bulk + luck + missed, history],
    settled: () => ['Good to print', proof(alike ? steady : usual), line(`These cases come in almost at once: on this day of past years, ${arrived(1)} were already on record. The usual comparison works.`) + luck, history],
    few: () => ['Too few cases', '', line(`There are ${count(c.now)} ${escape(what)} now and ${count(c.last)} a year before. With fewer than ${FEW}, one or two cases change the story: give both counts and no percentage.`), ''],
    alone: () => ['Last year is not here', '', line(`There are ${count(c.now)} ${escape(what)} for these dates and ${count(c.last)} for the same dates of ${before}. Some cities keep each year in its own data set: paste the link of last year’s too, after this one.`), ''],
    unknown: () => ['These data cannot tell', '', line(`They keep the day each case came in only since ${long(o.first ?? o.asOf)}, so last year’s count cannot be rebuilt as it stood. Save a copy today and compare with it in a year, or ask for the counts by the day of the report.`), ''],
  }[c.verdict]();
  return `<p class="verdict">${parts[0]}</p>${parts[1]}<div class="why">${parts[2]}</div>${parts[3]}`;
}
document.addEventListener('click', async (e) => {
  if (!e.target.matches?.('.copy')) return;
  const label = e.target.textContent;
  if (label === 'Copied') return;
  await navigator.clipboard.writeText(e.target.dataset.copy ?? e.target.closest('.proof, .ask-them').querySelector('.sentence').textContent);
  e.target.textContent = 'Copied';
  setTimeout(() => { e.target.textContent = label; }, 1600);
});
watch();

$('ask').addEventListener('submit', (e) => { e.preventDefault(); read($('link').value); });
$('columns').addEventListener('submit', (e) => { e.preventDefault(); fail(''); answer(); });
$('tries').addEventListener('click', (e) => { const n = e.target.dataset?.try; if (n === undefined) return; const [, link, more] = TRIES[n]; $('link').value = link; read(link, more, true); });
for (const id of ['happened', 'reported']) $(id).addEventListener('change', () => dates().catch((e) => fail(explain(e))));
for (const id of ['kind', 'words']) $(id).addEventListener('change', () => match().catch((e) => fail(explain(e))));
$('file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  fail(''); $('link').value = ''; $('answer').innerHTML = '';
  try {
    const t = table(await file.text()), sample = t.body.slice(0, 200), columns = t.header.map((h, n) => ({ field: h, name: h, dates: sample.filter((r) => day(r[n])).length }));
    const when = columns.filter((c) => c.dates > sample.length / 2), texts = columns.filter((c) => !when.includes(c));
    if (when.length < 2) throw new Error('This file needs two columns with dates: the day it happened and the day it was reported');
    source = { table: t };
    const picked = guess(when, texts);
    if (picked.reported === ENTERED) picked.reported = when.find((c) => c.field !== picked.happened).field;
    $('found').innerHTML = `<b>${escape(file.name)}</b>, with ${count(t.body.length)} rows. These columns are a guess: change them if they are wrong.`;
    $('caught').textContent = '';
    fields(when, texts, picked, {});
    await dates();
  } catch (error) { $('columns').hidden = true; fail(explain(error)); }
  e.target.value = '';
});

// The page grows while it is drawn, so the place that a link asks for moves. It is followed for a moment, or until the reader moves.
const goal = direct ? $('report') : location.hash.length > 1 && $(location.hash.slice(1));
if (goal) {
  const follow = new ResizeObserver(() => goal.scrollIntoView({ behavior: 'instant' })), stop = () => follow.disconnect();
  follow.observe(document.body);
  for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(event, stop, { once: true, passive: true });
  setTimeout(stop, 3000);
}
