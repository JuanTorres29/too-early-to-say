import { ENTERED, FEW, caught, check, day, fromTable, guess, iso, open, periods, plusDays, span, table } from './early.js';

const $ = (id) => document.getElementById(id);
const D = await (await fetch('data.json')).json();
const MONTHS = 'January February March April May June July August September October November December'.split(' ');
const long = (d, year = true) => `${MONTHS[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}${year ? `, ${d.slice(0, 4)}` : ''}`;
const count = (n) => n.toLocaleString('en-US');
const size = (x) => { const p = Math.abs(100 * x); return p >= 9.95 ? p.toFixed(0) : p.toFixed(1); };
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
    : `There were ${count(p.now)} ${plain} of ${show.year} on record, and ${count(p.old)} of ${show.year - 1}. Since that day, ${later[0]} more of ${show.year} have come in, and ${later[1]} more of ${show.year - 1}.${Number.isNaN(p.fair) ? '' : ` With both years at the same age, the change was ${signed(p.fair)}.`}`;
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
    + (fair ? el('text', { x: x(mid), y: y(S[mid].fair) + (above ? -12 : 22), 'text-anchor': 'middle', class: 'over' }, 'both years at the same age') : '')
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
$('crimes').innerHTML = '<tr><th>The change from the year before</th><th>Times it was read</th><th>Too low</th><th>Points off, on average</th><th>Pointed the wrong way</th><th>At the same age: points off</th><th>Wrong way</th></tr>'
  + PANELS.map(([crime, title]) => { const s = D.summary[crime]; return `<tr><td>${title}</td><td>${s.comparisons}</td><td>${s.too_low}</td><td>${Math.abs(s.mean_miss).toFixed(1)}</td><td>${s.wrong_way}</td><td>${s.fair_size.toFixed(1)}</td><td>${s.fair_wrong_way} of ${s.fair_comparisons}</td></tr>`; }).join('');

// --- The first half of 2026 ---

const HALF = await (await fetch('half.json')).json(), ends = PANELS.flatMap(([crime]) => [...HALF.crimes[crime].usual, ...HALF.crimes[crime].fair]), floor = Math.min(...ends) - 3.5, ceiling = Math.max(...ends) + 3;
$('half').innerHTML = PANELS.map(([crime, title]) => `<div><h3>${title}</h3><p class="small quiet">${HALF.crimes[crime].places} places</p><div id="half-${crime}"></div></div>`).join('');
PANELS.forEach(([crime, title]) => onWidth($(`half-${crime}`), (W) => {
  const { usual, fair } = HALF.crimes[crime], H = 236, L = 44, R = 8, T = 6, B = 26, n = HALF.days.length - 1, x = (k) => L + (k / n) * (W - L - R), y = (v) => T + ((ceiling - v) / (ceiling - floor)) * (H - T - B), pc = (v) => signed(v / 100);
  const path = (list) => list.map((v, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)} ${y(v).toFixed(1)}`).join(''), at = (k, v, below, bold) => el('text', { x: x(k), y: y(v) + (below ? 20 : -10), 'text-anchor': k ? 'end' : 'start', class: `over ${bold ? 'say' : ''}` }, pc(v));
  $(`half-${crime}`).innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${title}, January to June of 2026 against 2025. The usual comparison said ${pc(usual[0])} on July 10 and says ${pc(usual[n])} now. At the same age it was ${pc(fair[0])}, and it is ${pc(fair[n])}.">`
    + [-15, -10, -5, 0, 5].map((v) => el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: v ? 'var(--rule)' : 'var(--quiet)', 'stroke-width': v ? 1 : 1.5 }) + el('text', { x: L - 8, y: y(v) + 4.5, 'text-anchor': 'end' }, v ? signed(v / 100, 0) : '0')).join('')
    + el('path', { d: path(usual), fill: 'none', stroke: 'var(--wet)', 'stroke-width': 3, 'stroke-linejoin': 'round' }) + el('path', { d: path(fair), fill: 'none', stroke: 'var(--ink)', 'stroke-width': 3, 'stroke-linejoin': 'round' })
    + at(0, usual[0], true) + at(n, usual[n], true) + at(0, fair[0], false, true) + at(n, fair[n], false, true)
    + el('text', { x: L, y: H - 4, 'text-anchor': 'start' }, 'July 10') + el('text', { x: W - R, y: H - 4, 'text-anchor': 'end' }, long(HALF.days[n], false))
    + HALF.days.map((d, k) => el('rect', { x: x(k) - (W - L - R) / n / 2, y: T, width: (W - L - R) / n, height: H - T - B, fill: 'transparent', 'data-tip': `Read on ${long(d)}: ${pc(usual[k])} the usual way, ${pc(fair[k])} at the same age.` })).join('') + '</svg>';
}));

// --- Where it is too early today ---

const [W, PLACES] = await Promise.all(['watch.json', 'places.json'].map(async (file) => (await fetch(file)).json()));
const placeOf = (cell) => PLACES.find((p) => p.place === cell.place), ready = (cell) => cell.fair !== null && ['early', 'settled'].includes(cell.verdict);
const called = (cell) => ({ what: placeOf(cell).crimes[cell.crime].what ?? NAMES[cell.crime][1], where: `in ${cell.place}` });
const points = (x) => { const n = (100 * x).toFixed(1); return `${n} ${n === '1.0' ? 'point' : 'points'}`; };
const drawn = W.cells.filter(ready).flatMap((c) => [c.usual, c.fair]), LOW = Math.floor(10 * Math.min(...drawn)) / 10, HIGH = Math.ceil(10 * Math.max(...drawn)) / 10;
const across = (v) => `${((100 * (v - LOW)) / (HIGH - LOW)).toFixed(2)}%`, TENS = Array.from({ length: Math.round(10 * (HIGH - LOW)) + 1 }, (_, n) => Math.round(10 * LOW + n) / 10);
const guides = TENS.map((v) => el('line', { x1: across(v), x2: across(v), y1: 0, y2: '100%', stroke: v ? 'var(--rule)' : 'var(--quiet)', 'stroke-width': v ? 1 : 1.5 })).join('');
const lane = (c) => `<svg width="100%" height="44" aria-hidden="true">${guides}${el('line', { x1: across(c.usual), x2: across(c.fair), y1: 22, y2: 22, stroke: 'var(--wet)', 'stroke-width': 2 })}${el('rect', { x: across(c.usual), y: 13, width: 6, height: 18, transform: 'translate(-3 0)', fill: 'var(--wet)' })}${el('circle', { cx: across(c.fair), cy: 22, r: 6, fill: 'var(--ink)', stroke: 'var(--paper)', 'stroke-width': 1.5 })}</svg>`;
let picked = 'rape';

function watch() {
  const cells = W.cells.filter((c) => c.crime === picked).sort((a, b) => ready(b) - ready(a) || (b.fair - b.usual) - (a.fair - a.usual)), good = cells.filter(ready), plain = NAMES[picked][1];
  const turned = good.filter((c) => c.usual < 0 && c.fair > 0).length, gap = good.reduce((s, c) => s + c.fair - c.usual, 0) / good.length, old = plusDays(W.read, -21);
  $('watch-says').textContent = gap < 0.01 ? `For ${plain} the two ways agree: on average they are ${points(gap)} apart, so the usual comparison can be printed.`
    : `On average, the two ways are ${points(gap)} apart.${turned ? ` In ${turned} of the ${good.length} places, the usual one says that ${plain} fell this year, and at the same age they did not.` : ''}`;
  $('watch').innerHTML = `<thead><tr><th scope="col">This year so far</th><th scope="col" class="lane"><svg width="100%" height="18" aria-hidden="true">${TENS.map((v) => el('text', { x: across(v), y: 13, 'text-anchor': 'middle' }, v ? signed(v, 0) : '0')).join('')}</svg></th><th scope="col">Usual</th><th scope="col">Same age</th></tr></thead><tbody>${cells.map((c) => `<tr><th scope="row"><button type="button" aria-expanded="false" data-cell="${W.cells.indexOf(c)}">${c.place}</button>${c.to < old ? `<span class="small quiet">to ${long(c.to, false)}</span>` : ''}</th>${ready(c)
    ? `<td class="lane">${lane(c)}</td><td class="quiet">${signed(c.usual)}</td><td><b>${signed(c.fair)}</b></td>` : `<td colspan="3" class="small quiet none">${c.verdict === 'few' ? `Too few cases to compare: ${count(c.now)} this year and ${count(c.last)} last year` : 'These data cannot tell yet'}</td>`}</tr>`).join('')}</tbody>`;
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
  $('check').scrollIntoView();
  read($('link').value, { ...p, ...called(c), words: p.crimes[c.crime].words }, true).then(() => $('answer').scrollIntoView({ block: 'nearest' }));
});
document.querySelector('.kinds').addEventListener('click', (e) => { if (e.target.dataset.crime) { picked = e.target.dataset.crime; watch(); } });
$('watch-when').textContent = `Read on ${long(W.read)}.${W.silent.length ? ` ${W.silent.join(' and ')} did not answer that day.` : ''}`;

// --- What the police had printed a year before ---

const P = await (await fetch('printed.json')).json(), GREW = [['rape', 'Rape'], ['aggravated assault', 'Aggravated assault'], ['burglary', 'Burglary'], ['robbery', 'Robbery'], ['total', 'All in the report']].filter(([crime]) => P.summary[crime]);
const THEM = { rape: 'rapes', robbery: 'robberies', 'aggravated assault': 'aggravated assaults', murder: 'murders', burglary: 'burglaries', larceny: 'larcenies', 'car theft': 'car thefts', violent: 'violent crimes', property: 'property crimes', total: 'crimes' };
const upper = (s) => s[0].toUpperCase() + s.slice(1);
$('printed-many').textContent = `${count(P.reports)} old reports of ${P.places.length} departments`;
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
        return el('circle', { cx: x(grew), cy: middle + level * 6.4, r: 3.9, fill: wrong ? 'var(--ink)' : 'var(--paper)', 'fill-opacity': wrong ? 1 : 0.4, stroke: 'var(--ink)', 'stroke-width': 1.3, 'data-tip': `${place}, ${year}. The count of the year before had moved ${signed(grew)} when it was printed again. As printed, the change of the year was ${signed(printed)}. At the same age it was ${signed(same)}.` });
      }).join('');
      const label = `${title} <tspan style="font-weight:500;fill:var(--quiet)">${signed(P.summary[crime].grew)}</tspan>`;
      return el('text', { x: 0, y: side ? middle + 5 : row * k + 13, class: 'say over' }, label) + dots;
    }).join('') + '</svg>';
});

function beside() {
  const p = P.places.find((q) => q.name === $('department').value), rows = Object.entries(p.crimes), day0 = long(p.through), [now, last, then, ...from] = p.crimes[$('printed-crime').value];
  const crime = $('printed-crime').value, what = p.calls?.[crime] ?? THEM[crime], few = (c) => c[1] < FEW || c[2] < FEW, between = from.length > 1, near = from.length === 1 && from[0].slice(5) !== p.through.slice(5), a = then ? now / last - 1 : 0, b = then ? now / then - 1 : 0;
  const verb = (v) => (Math.abs(v) < 0.0005 ? 'the same as' : `${v > 0 ? 'up' : 'down'} ${size(v)}% from`);
  const good = then && `As of ${day0}, ${p.who} had counted ${count(now)} ${what} since January 1. Their ${between ? 'reports of a year earlier had about ' : `report of a year earlier had ${near ? 'about ' : ''}`}${count(Math.round(then))} for the same dates, so the count is ${Math.abs(b) < 0.0005 ? 'the same' : `${b > 0 ? 'up' : 'down'} ${size(b)}%`}.`;
  const cells = rows.map(([c, v]) => `<tr${c === crime ? ' class="on"' : ''}><td>${upper(p.calls?.[c] ?? THEM[c])}</td><td>${count(v[0])}</td><td>${count(v[1])}</td><td>${v[2] ? count(Math.round(v[2])) : ''}</td>${v[2] && !few(v) ? `<td class="quiet">${signed(v[0] / v[1] - 1)}</td><td><b>${signed(v[0] / v[2] - 1)}</b></td>` : `<td colspan="2" class="quiet small">${v[2] ? 'too few cases' : 'not comparable'}</td>`}</tr>`).join('');
  $('beside').innerHTML = `<div class="scroll"><table><tr><th>January 1 to ${long(p.through)}</th><th>This year</th><th>Last year, as printed now</th><th>Last year, as printed then</th><th>Change, as printed</th><th>At the same age</th></tr>${cells}</table></div>`
    + (then && !few([now, last, then]) ? `<div class="proof">${Math.abs(a - b) >= 0.01 ? `<p class="cut"><s>${escape(`${upper(what)} are ${verb(a)} last year.`)}</s></p>` : ''}<p class="sentence">${escape(good)}</p><button type="button" class="copy">Copy the sentence</button></div>` : '')
    + (p.keeps ? `<p class="text" style="margin-top:18px">This department already does it: it prints last year’s count as it stood then, so its change can be printed as it is.</p>` : '') + `<p class="text small quiet" style="margin-top:16px">From <a href="${escape(p.report)}">the report of ${day0}</a>${p.before.length ? ` and ${p.before.map(([d, link]) => `<a href="${escape(link)}">${long(d)}</a>`).join(' and ')}${between ? '. No report was found for the same day, so the count is the point between those two' : near ? '. No report was found for the same day, so the count of that one was adjusted in proportion to the days' : ''}` : ''}.${rows.some(([, v]) => !v[2]) ? ` ${p.why ?? 'Where a cell is empty, the report of a year ago was not found.'}` : ''}</p>`;
}
options($('department'), P.places.filter((p) => Object.values(p.crimes).some((v) => v[2])).map((p) => [p.name, `${p.name}, ${p.state}`]), 'Los Angeles');
let wanted = 'rape';
function crimes() { const list = Object.entries(P.places.find((q) => q.name === $('department').value).crimes).filter(([, v]) => v[2]).map(([c]) => c); options($('printed-crime'), list.map((c) => [c, upper(THEM[c])]), list.includes(wanted) ? wanted : list[0]); beside(); }
$('department').addEventListener('change', crimes);
$('printed-crime').addEventListener('change', () => { wanted = $('printed-crime').value; beside(); });
crimes();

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

/** From January 1 to the last day with cases. */
async function dates() {
  const s = source.data ? await span(source.data, $('happened').value, $('reported').value) : tableSpan();
  source.span = s;
  $('to').value = s.lastCase < s.reading ? s.lastCase : plusDays(s.reading, -1);
  $('from').value = `${$('to').value.slice(0, 4)}-01-01`;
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
  const kept = !Number.isNaN(c.fair), alike = Math.abs(c.fair) < c.chance, versus = alike ? 'the two are about the same' : `this year is ${c.fair > 0 ? 'up' : 'down'} ${size(c.fair)}%`;
  const added = c.added.map(([d, n]) => `${count(n)} on ${long(d)}`).join(' and ');
  const fair = `As of ${asOf}, there were ${count(c.now)} ${them} on record for ${whole ? year : `${long(o.from, false)} to ${long(o.to, false)}`}. A year earlier there were ${count(c.lastThen)} for ${whole ? before : 'the same dates'}${added ? `, counting the old cases that were added to the record all at once (${added})` : ''}, so ${versus}. More reports are still coming in for both years.`;
  const arrived = (digits) => `${(100 * c.arrived).toFixed(digits)}%`, line = (text) => `<p class="text">${text}</p>`;
  const luck = kept ? line(`With counts of this size, chance alone moves the change by up to ${(100 * c.chance).toFixed(0)} points either way${alike ? ', so this is neither a rise nor a fall' : ''}.`) : '';
  const missed = o.off ? line(`In the years before, the usual comparison ended ${(100 * o.off[0]).toFixed(1)} points away from what the data say now, on average. At the same age it was ${(100 * o.off[1]).toFixed(1)}.`) : '';
  const bulk = added ? line(`This portal took in old cases of several years at once: ${added}, from ${whole ? before : `the same dates of ${before}`}. That is a change in the records and not people who reported late, so here they count from the first day.`) : '';
  const history = c.past.length ? `<div class="scroll"><table><tr><th>On the same day of</th><th>You would have printed</th><th>At the same age</th><th>The data say now</th></tr>${c.past.map((p) => `<tr><td>${+year - p.back}</td><td>${signed(p.read)}</td><td>${Number.isNaN(p.fair) ? 'not kept' : signed(p.fair)}</td><td>${signed(p.now)}</td></tr>`).join('')}</table></div>` : '';
  const steady = `As of ${asOf}, there were ${count(c.now)} ${them} on record for ${whole ? year : `${long(o.from, false)} to ${long(o.to, false)}`}, about the same as the ${count(c.last)} ${whole ? `of ${before}` : `for the same dates of ${before}`}.`;
  const print = (good, bad) => `<div class="proof">${bad ? `<p class="cut"><s>${escape(bad)}</s></p>` : ''}<p class="sentence">${escape(good)}</p><button type="button" class="copy">Copy the sentence</button></div>`;
  const parts = {
    early: () => ['Too early to say', kept ? print(fair, usual) : '', line(`On this day of past years, only ${arrived(0)} of the cases that are now on record had come in. ${kept ? 'The year before has had twelve more months.' : 'The portal did not keep last year’s count at the same age, so give the count and no comparison.'}`) + bulk + luck + missed, history],
    settled: () => ['Good to print', print(alike ? steady : usual), line(`These cases come in almost at once: on this day of past years, ${arrived(1)} were already on record. The usual comparison works.`) + luck, history],
    few: () => ['Too few cases', '', line(`There are ${count(c.now)} ${escape(what)} now and ${count(c.last)} a year before. With fewer than ${FEW}, one or two cases change the story: give both counts and no percentage.`), ''],
    alone: () => ['Last year is not here', '', line(`There are ${count(c.now)} ${escape(what)} for these dates and ${count(c.last)} for the same dates of ${before}. Some cities keep each year in its own data set: paste the link of last year’s too, after this one.`), ''],
    unknown: () => ['These data cannot tell', '', line(`They keep the day each case came in only since ${long(o.first ?? o.asOf)}, so last year’s count cannot be rebuilt as it stood. Save a copy today and compare with it in a year, or ask for the counts by the day of the report.`), ''],
  }[c.verdict]();
  return `<p class="verdict">${parts[0]}</p>${parts[1]}<div class="why">${parts[2]}</div>${parts[3]}`;
}
document.addEventListener('click', async (e) => {
  if (!e.target.matches?.('.copy')) return;
  await navigator.clipboard.writeText(e.target.parentNode.querySelector('.sentence').textContent);
  e.target.textContent = 'Copied';
  setTimeout(() => { e.target.textContent = 'Copy the sentence'; }, 1600);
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
