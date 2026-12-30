// The same comparison, read on different days. A day is a string like "2026-12-31": they sort like dates.

export const iso = (time) => new Date(time).toISOString().slice(0, 10);
export const plusDays = (day, n) => iso(Date.parse(day) + n * 864e5);
export function plusYears(day, n) {
  const year = +day.slice(0, 4) + n;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return year + (day.slice(4) === '-02-29' && !leap ? '-02-28' : day.slice(4));
}

/** What to compare on a day: the year so far or, in January and February, the whole one that ended, because the new one has few cases yet. */
export function yearAt(day) {
  const year = +day.slice(0, 4), ended = day.slice(5, 7) < '03';
  return ended ? [`${year - 1}-01-01`, `${year - 1}-12-31`] : [`${year}-01-01`, day];
}

/** Cases reported before a day, in a list of [day reported, cases]. */
export const before = (list, day) => list.reduce((sum, [reported, cases]) => sum + (reported < day ? cases : 0), 0);
export const change = (now, then) => (then > 0 ? now / then - 1 : NaN);

export const FEW = 50;                       // with fewer cases, chance decides
const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;

/** Days on which a portal took in at once old cases of several years, and the largest part of a year that came in that way. */
export function loads(periods, reading, start = '') {
  const found = new Map();
  periods.slice(1).forEach((list, n) => {
    const enough = Math.max(10, before(list, reading) / 50), days = new Map();
    for (const [day, cases] of list) if (day > start && day >= plusYears(reading, -n - 1) && day < reading) days.set(day, (days.get(day) ?? 0) + cases);
    for (const [day, cases] of days) if (cases >= enough) found.set(day, [...(found.get(day) ?? []), cases / before(list, reading)]);
  });
  return [...found].filter(([, parts]) => parts.length > 1).map(([day, parts]) => ({ day, part: Math.max(...parts) }));
}

/** Whether the data have a whole year. When they begin in the middle of it, its first case is late and did not come in with a large load. */
function whole(list, from) {
  const [day, first] = list.reduce((a, b) => (b[0] < a[0] ? b : a), ['9999', 0]);
  return day <= plusDays(from, 60) || first > before(list, '9999') / 10;
}

/**
 * Reads one comparison the usual way and with last year as it stood then, and tries both on the years before.
 * periods[k] has the cases of the same dates k years back; reading is the day after the last one in the data;
 * start is the day from which the data keep the date each case came in; from is the first of the dates, this year.
 * A load of old cases is a change in the records, not people who reported late, so it counts as if it had been there from the
 * first day. If it brought more than a third of a year, the portal loaded everything again: nothing can be read before it.
 */
export function check(lists, reading, start = '', from = '') {
  const cut = from ? lists.findIndex((list, k) => k > 0 && !whole(list, plusYears(from, -k))) : -1;
  if (cut > 0) lists = lists.slice(0, Math.max(cut, 2));
  const loaded = loads(lists, reading, start);
  start = loaded.filter((l) => l.part > 1 / 3).reduce((last, l) => (l.day > last ? l.day : last), start);
  const added = loaded.map((l) => l.day).filter((day) => day > start);
  const periods = lists.map((list) => list.map(([day, cases]) => [added.includes(day) ? '' : day, cases]));
  const on = (k, back) => before(periods[k], plusYears(reading, -back));
  const kept = (back) => plusYears(reading, -back) > start;
  const now = on(0, 0), last = on(1, 0), lastThen = kept(1) ? on(1, 1) : 0;
  const usual = change(now, last), fair = change(now, lastThen);
  const past = [];
  for (let k = 1; k + 1 < periods.length; k++) {
    if (!kept(k) || Math.min(on(k, k), on(k + 1, k)) < FEW) continue;
    const same = kept(k + 1) && on(k + 1, k + 1) >= FEW ? change(on(k, k), on(k + 1, k + 1)) : NaN;
    past.push({ back: k, read: change(on(k, k), on(k + 1, k)), fair: same, now: change(on(k, 0), on(k + 1, 0)) });
  }
  const old = periods.map((_, k) => k).filter((k) => k > 0 && kept(k) && on(k, 0) >= FEW);
  const arrived = old.length ? old.reduce((s, k) => s + on(k, k), 0) / old.reduce((s, k) => s + on(k, 0), 0) : NaN;
  const chance = 1.96 * Math.sqrt(1 / now + 1 / lastThen);
  const miss = past.length ? mean(past.map((p) => p.read - p.now)) : NaN;
  let verdict = 'early';
  if (now >= FEW && (cut === 1 || last < now / 20)) verdict = 'alone';
  else if (now < FEW || last < FEW) verdict = 'few';
  else if (Number.isNaN(arrived)) verdict = 'unknown';
  else if (arrived > 0.985 && !(Math.abs(miss) > 0.01)) verdict = 'settled';
  const late = added.filter((day) => day >= plusYears(reading, -1)).map((day) => [day, lists[1].reduce((sum, [d, cases]) => sum + (d === day ? cases : 0), 0)]).filter(([, cases]) => cases);
  return { now, last, lastThen, usual, fair, past, arrived, chance, miss, verdict, start, added: kept(1) ? late : [] };
}

// --- What an open data portal of a city answers. Most of them run on Socrata or on ArcGIS, each with the same questions in every city. ---

async function get(url) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`The portal answered ${answer.status}`);
  return answer.json();
}

// Each portal knows five things: about(link), the columns; ends(set, field), the first and the last day; days(set, …), the cases
// of some dates by the day they were reported; values(set, field, words), the kinds of case; and whether it keeps the day a row entered.

export const ENTERED = ':created_at';
const quote = (text) => text.replaceAll("'", "''");
const column = (name) => (name === ENTERED ? "to_floating_timestamp(:created_at,'UTC')" : `\`${name}\``);

// Some portals keep their dates as text, like 2026-01-31 10:00 or 01/31/2026 10:00. Turned into 2026-01-31, they sort and compare as dates.
const SHAPES = {
  iso: [/^\d{4}-\d{2}-\d{2}/, (c) => `substring(${c},1,10)`],
  us: [/^\d{2}\/\d{2}\/\d{4}/, (c) => `substring(${c},7,4) || '-' || substring(${c},1,2) || '-' || substring(${c},4,2)`],
};
export const shape = (values) => (values.length ? Object.keys(SHAPES).find((k) => values.every((v) => SHAPES[k][0].test(v))) : undefined);
const moment = (set, field) => (set.shapes[field] ? SHAPES[set.shapes[field]][1](column(field)) : column(field));
const dayOf = (set, field) => (set.shapes[field] ? moment(set, field) : `date_trunc_ymd(${column(field)})`);
const between = (set, field, from, until) => `${moment(set, field)} >= '${from}' AND ${moment(set, field)} < '${until}'`;
const catching = (name, words) => (name && words.length ? ` AND (${words.map((w) => `upper(${name}) like '%${quote(w.toUpperCase())}%'`).join(' OR ')})` : '');

export function address(link) {
  const found = link.trim().match(/^(?:https?:\/\/)?([a-z0-9.-]+\.[a-z]{2,})\/.*?\b([a-z0-9]{4}-[a-z0-9]{4})\b/i);
  return found && { domain: found[1].toLowerCase(), id: found[2].toLowerCase() };
}
const ask = ({ domain, id }, query) => get(`https://${domain}/resource/${id}.json?$query=${encodeURIComponent(query)}`);

const SOCRATA = {
  enters: true,
  async about(link) {
    const place = address(link);
    if (!place) throw new Error('That is not the link of a data set. On Socrata it ends in two groups of four letters and numbers, like ijzp-q8t2. On ArcGIS it has /datasets/ or FeatureServer in it');
    const about = await get(`https://${place.domain}/api/views/${place.id}.json`);
    const pick = (...types) => (about.columns ?? []).filter((c) => types.includes(c.dataTypeName)).map((c) => ({ field: c.fieldName, name: c.name }));
    const dates = pick('calendar_date', 'floating_timestamp', 'date', 'fixed_timestamp'), texts = pick('text'), shapes = {};
    if (dates.length < 2) {
      const sample = await get(`https://${place.domain}/resource/${place.id}.json?$limit=50`);
      for (const c of texts) if (/date|time|occ|rep/i.test(`${c.field} ${c.name}`)) shapes[c.field] = shape(sample.map((r) => r[c.field]).filter(Boolean));
      dates.push(...texts.filter((c) => shapes[c.field]));
    }
    return { ...place, name: about.name, dates, texts: texts.filter((c) => !shapes[c.field]), shapes };
  },
  async ends(set, field, until) {
    const [r] = await ask(set, `SELECT max(${moment(set, field)}) AS last, min(${moment(set, field)}) AS first WHERE ${between(set, field, '1900-01-01', until)}`);
    return r?.last ? [r.first.slice(0, 10), r.last.slice(0, 10)] : [];
  },
  async days(set, { happened, reported, kind, words, from, until }) {
    const rows = await ask(set, `SELECT ${dayOf(set, reported)} AS day, count(*) AS cases WHERE ${between(set, happened, from, until)}${catching(kind && column(kind), words)} GROUP BY day LIMIT 20000`);
    return rows.filter((r) => r.day).map((r) => [r.day.slice(0, 10), +r.cases]);
  },
  async values(set, kind, words) {
    const rows = await ask(set, `SELECT ${column(kind)} AS value, count(*) AS cases WHERE 1=1${catching(column(kind), words)} GROUP BY value ORDER BY cases DESC LIMIT 40`);
    return rows.map((r) => [r.value, +r.cases]);
  },
};

/** ArcGIS says 200 even when it fails, and puts the error inside. */
async function arcgis(url, parameters = {}) {
  const answer = await get(`${url}?${new URLSearchParams({ ...parameters, f: 'json' })}`);
  if (answer.error) throw new Error(`The portal answered ${answer.error.code}`);
  return answer;
}
const slug = (title = '') => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const secure = (url) => url.replace(/^(https?:\/\/)?/i, 'https://').replace(/\/+$/, '');

/** The parts of the ways to link to a data set on ArcGIS: the service itself, its page in ArcGIS Online, or its page in the hub of a city. */
export function layer(link) {
  const service = link.trim().match(/^(\S+?\/(?:Feature|Map)Server)(?:\/(\d+))?(?=[/?#]|$)/i);
  if (service) return { service: secure(service[1]), number: service[2] };
  const item = link.match(/(?:datasets\/|[?&]id=|\/items\/)([0-9a-f]{32})(?:_(\d+))?/i);
  if (item) return { item: item[1], number: item[2] ?? link.match(/[?&]sublayer=(\d+)/)?.[1] };
  const page = link.trim().match(/^(?:https?:\/\/)?([a-z0-9.-]+\.[a-z]{2,})\/(?:.*\/)?datasets\/(?:[^/?#]*?::)?([^/?#]+)/i);
  return page && { hub: page[1].toLowerCase(), page: page[2].toLowerCase() };
}

async function serviceOf({ service, item, hub, page, number }) {
  if (item) ({ url: service } = await arcgis(`https://www.arcgis.com/sharing/rest/content/items/${item}`));
  if (hub) {
    const found = (await get(`https://${hub}/api/search/v1/collections/all/items?limit=20&q=${encodeURIComponent(page.replaceAll('-', ' '))}`)).features.map((f) => f.properties).filter((p) => p.url);
    service = (found.find((p) => slug(p.title) === page) ?? found[0])?.url;
  }
  const parts = service && layer(service);
  if (!parts?.service) throw new Error('That link is not a table of data. Look for the one that ends in FeatureServer/0, in the page of the data set');
  number ??= parts.number;
  if (number === undefined) {
    const about = await arcgis(parts.service), all = [...(about.layers ?? []), ...(about.tables ?? [])];
    number = (all.find((l) => slug(l.name) === page) ?? all[0])?.id;
  }
  return `${parts.service}/${number}`;
}

const COUNT = JSON.stringify([{ statisticType: 'count', onStatisticField: 'ID', outStatisticFieldName: 'cases' }]);
const on = (field, from, until) => `${field} >= DATE '${from}' AND ${field} < DATE '${until}'`;

const ARCGIS = {
  async about(link) {
    const url = await serviceOf(layer(link)), about = await arcgis(url);
    const pick = (types) => (about.fields ?? []).filter((c) => types.test(c.type)).map((c) => ({ field: c.name, name: c.alias || c.name }));
    const id = about.objectIdField ?? about.fields?.find((c) => c.type === 'esriFieldTypeOID')?.name;
    return { url, domain: new URL(url).host, name: about.name, dates: pick(/Date/), texts: pick(/String/), count: COUNT.replace('ID', id), zone: about.dateFieldsTimeReference?.timeZoneIANA ?? 'UTC' };
  },
  async ends(set, field, until) {
    const both = ['min', 'max'].map((statisticType) => ({ statisticType, onStatisticField: field, outStatisticFieldName: `${statisticType}_day` }));
    const { features } = await arcgis(`${set.url}/query`, { where: on(field, '1900-01-01', until), outStatistics: JSON.stringify(both) });
    const found = Object.fromEntries(Object.entries(features[0]?.attributes ?? {}).map(([k, v]) => [k.toLowerCase(), v]));
    const day = (v) => (typeof v === 'number' ? new Intl.DateTimeFormat('en-CA', { timeZone: set.zone, dateStyle: 'short' }).format(v) : v.slice(0, 10));
    return found.max_day ? [day(found.min_day), day(found.max_day)] : [];
  },
  async days(set, { happened, reported, kind, words, from, until }) {
    const where = on(happened, from, until) + catching(kind, words), day = ['YEAR', 'MONTH', 'DAY'].map((part) => `EXTRACT(${part} FROM ${reported})`).join();
    const some = (more = '') => arcgis(`${set.url}/query`, { where: where + more, groupByFieldsForStatistics: day, outStatistics: set.count });
    let answers = [await some()];
    if (answers[0].exceededTransferLimit) {                          // more days than it sends at once: one year of reports at a time
      const years = [plusYears(from, 1)];
      while (years.at(-1) <= iso(Date.now())) years.push(plusYears(years.at(-1), 1));
      answers = await Promise.all(years.map((end, n) => some(n ? ` AND ${on(reported, years[n - 1], end)}` : ` AND ${reported} < DATE '${end}'`)));
    }
    return answers.flatMap((a) => a.features).map(({ attributes }) => {
      const parts = Object.entries(attributes).sort(([a], [b]) => (a < b ? -1 : 1)), date = parts.filter(([k]) => k.toLowerCase() !== 'cases').map(([, v]) => v);
      return date.every(Boolean) && [date.map((v, n) => String(v).padStart(n ? 2 : 4, '0')).join('-'), parts.find(([k]) => k.toLowerCase() === 'cases')[1]];
    }).filter(Boolean);
  },
  async values(set, kind, words) {
    const { features } = await arcgis(`${set.url}/query`, { where: `1=1${catching(kind, words)}`, groupByFieldsForStatistics: kind, outStatistics: set.count, orderByFields: 'cases DESC' });
    return features.slice(0, 40).map(({ attributes }) => { const cases = Object.keys(attributes).find((k) => k.toLowerCase() === 'cases'); return [attributes[Object.keys(attributes).find((k) => k !== cases)], attributes[cases]]; });
  },
};

const HAPPENED = /occ|offen[cs]e|crash|incident|happen|cmplnt_fr|event|start|begin|from|injur|death|accident|collision|date_of/i;
const REPORTED = /report|rptd|rpt|receiv|enter|creat|filed|record|notif|open|call/i;

/** The two dates and the kind of case, by the names of the columns. A person can change them. */
export function guess(dates, texts) {
  const best = (list, points, floor) => list.map((c) => [points(`${c.field} ${c.name}`), c.field]).filter(([s]) => s > floor).sort((a, b) => b[0] - a[0])[0]?.[1];
  const date = (yes, no) => (n) => (yes.test(n) ? 2 : 0) - (no.test(n) ? 1 : 0) - (/updat|modif|edit|clear|clos|(^|[^a-z])end|_to_|through|approv|dispos|status|due_|expir/i.test(n) ? 3 : 0);
  const reported = best(dates, date(REPORTED, /occ|offen[cs]e|happen|cmplnt_fr/i), 0);
  const rest = dates.filter((c) => c.field !== reported);
  const happened = best(rest, date(HAPPENED, REPORTED), 0) ?? best(rest, date(/date/i, REPORTED), -1) ?? rest[0]?.field;
  const kind = (n) => (/desc/i.test(n) ? 3 : /type|nature|narrative|charge|cause|offense$|crime$/i.test(n) ? 2 : 0) + (/primary/i.test(n) ? 2 : 0) + (/ofns|offen[cs]e|crime|nibr/i.test(n) ? 1 : 0) + (/nibr/i.test(n) ? 1 : 0)
    - (/against|locat|prem|place|weapon|status|street|day_of|report|hate|gang|statute|(code|cd|id|no|number)$/i.test(n) ? 4 : 0);
  return { happened, reported: reported ?? ENTERED, kind: best(texts, kind, 0) ?? texts[0]?.field };
}

async function openOne(link) {
  const portal = layer(link) ? ARCGIS : SOCRATA, set = await portal.about(link);
  if (!set.dates.length) throw new Error('This data set has no column with a date');
  const found = guess(set.dates, set.texts);
  if (!portal.enters && found.reported === ENTERED) found.reported = set.dates.find((c) => c.field !== found.happened)?.field;
  if (!found.happened || !found.reported) throw new Error('This data set only has the day of the report, so this page cannot see how late its cases come in. Counts by that day move less, but compare them with what was printed a year ago');
  return { ...set, portal, guess: found };
}

/** One link, or several when a city keeps each year in its own data set. The columns are those of the first one. */
export async function open(links) {
  const sets = await Promise.all(links.trim().split(/[\s,;]+/).map(openOne));
  return { ...sets[0], sets };
}

/** The same column in another data set of the city, where it may have another name. */
const own = (set, role, field) => (field === ENTERED || [...set.dates, ...set.texts].some((c) => c.field === field) ? field : set.guess[role]);
const inAll = async (data, one) => (await Promise.all(data.sets.map(one))).flat();

/** The values that the words catch, with their cases, so that a person sees what is being counted. */
export async function caught(data, kind, words) {
  const all = new Map();
  for (const [value, cases] of await inAll(data, (set) => set.portal.values(set, own(set, 'kind', kind), words))) all.set(value ?? '(blank)', (all.get(value ?? '(blank)') ?? 0) + cases);
  return [...all].sort((a, b) => b[1] - a[1]);
}

/** The last day with data and the first one from which the portal kept what came in. */
export async function span(data, happened, reported) {
  const tomorrow = plusDays(iso(Date.now()), 1);
  const ends = (role, field) => inAll(data, (set) => set.portal.ends(set, own(set, role, field), tomorrow));
  const [came, was] = (await Promise.all([ends('reported', reported), ends('happened', happened)])).map((days) => days.sort());
  if (!came.length || !was.length) throw new Error('Those columns have no dates');
  return { reading: plusDays(came.at(-1), 1), lastCase: was.at(-1), first: came[0] };
}

export function periods(data, { happened, reported, kind, words, from, to, years = 6 }) {
  return Promise.all(Array.from({ length: years + 1 }, (_, k) => inAll(data, (set) => set.portal.days(set, {
    happened: own(set, 'happened', happened), reported: own(set, 'reported', reported), kind: kind && own(set, 'kind', kind), words, from: plusYears(from, -k), until: plusDays(plusYears(to, -k), 1),
  }))));
}

// --- A table from the reader's own computer. It is read here and goes nowhere. ---

export function table(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = text.charCodeAt(0) === 0xfeff ? 1 : 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); if (row.length > 1 || row[0]) rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [header = [], ...body] = rows;
  return { header, body };
}

/** 2026-01-31, 1/31/2026 or 01/31/26, with or without the hour. Anything else is not a date. */
export function day(value = '') {
  let m = value.match(/^\s*(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) m = [m[1], m[2], m[3]];
  else if ((m = value.match(/^\s*(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})\b/))) m = [m[3].length === 2 ? `20${m[3]}` : m[3], m[1], m[2]];
  else return '';
  const text = `${m[0]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  return Number.isNaN(Date.parse(text)) ? '' : text;
}

export function fromTable({ header, body }, { happened, reported, kind, words, from, to, years = 6 }) {
  const h = header.indexOf(happened), r = header.indexOf(reported), k = header.indexOf(kind), upper = words.map((w) => w.toUpperCase());
  const lists = Array.from({ length: years + 1 }, () => new Map()), limits = lists.map((_, n) => [plusYears(from, -n), plusYears(to, -n)]);
  for (const row of body) {
    const a = day(row[h]), b = day(row[r]);
    if (!a || !b || (upper.length && k >= 0 && !upper.some((w) => (row[k] ?? '').toUpperCase().includes(w)))) continue;
    limits.forEach(([start, end], n) => { if (a >= start && a <= end) lists[n].set(b, (lists[n].get(b) ?? 0) + 1); });
  }
  return lists.map((m) => [...m]);
}
