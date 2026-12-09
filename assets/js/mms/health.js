// MMS Health tab: analysis of daily Apple Health figures (collection health_daily).
// Nothing is logged by hand here: figures arrive from healthmcp through the MMS tools.
// Pure functions for the numbers (tested in tests/unit/mms-health.test.js), plus the HTML.

import { HEALTH_FIELDS } from './model.js';
import { esc, fmtDate } from './ui.js';

const DAY = 864e5;
const WEEKLY_TOTAL = new Set(['run_km', 'run_min', 'workout_min']);
const KPI_ORDER = ['steps', 'sleep_h', 'resting_hr', 'hrv_ms', 'weight_kg', 'run_km', 'exercise_min', 'vo2max', 'active_kcal'];

export function fieldInfo(key) {
  return HEALTH_FIELDS.find((f) => f.key === key) || { key, label: key.replace(/_/g, ' '), unit: '', agg: 'avg', better: '', group: 'other' };
}
const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (dateStr, n) => iso(new Date(Date.parse(dateStr + 'T00:00:00Z') + n * DAY));
export function mondayOf(dateStr) {
  const d = new Date(dateStr + 'T00:00:00Z');
  return addDays(dateStr, -((d.getUTCDay() + 6) % 7));
}
function round(n, key) {
  if (n === null || n === undefined || !Number.isFinite(n)) return null;
  const big = ['steps', 'active_kcal'].includes(key) || Math.abs(n) >= 1000;
  return big ? Math.round(n) : Math.round(n * 10) / 10;
}
export function fmtNum(n, key) {
  const r = round(n, key);
  return r === null ? '–' : r.toLocaleString('en-GB');
}

// Numeric fields present in the rows, standard ones first.
export function fieldsIn(rows) {
  const seen = new Set();
  for (const r of rows) for (const [k, v] of Object.entries(r)) if (typeof v === 'number' && k !== 'archived') seen.add(k);
  const std = HEALTH_FIELDS.map((f) => f.key).filter((k) => seen.has(k));
  return [...std, ...[...seen].filter((k) => !std.includes(k)).sort()];
}

// Average per day with data, or total, of a field over [from, to] (inclusive dates).
export function stat(rows, key, from, to) {
  const vals = rows.filter((r) => r.date >= from && r.date <= to && typeof r[key] === 'number').map((r) => r[key]);
  if (!vals.length) return { avg: null, sum: null, days: 0, min: null, max: null };
  const sum = vals.reduce((a, b) => a + b, 0);
  return { avg: sum / vals.length, sum, days: vals.length, min: Math.min(...vals), max: Math.max(...vals) };
}

// Weekly series: daily average per week, or the week's total for training fields.
export function weekly(rows, key, from, to) {
  const out = [];
  for (let w = mondayOf(from); w <= to; w = addDays(w, 7)) {
    const s = stat(rows, key, w, addDays(w, 6));
    out.push({ week: w, value: s.days ? (WEEKLY_TOTAL.has(key) ? s.sum : s.avg) : null, days: s.days });
  }
  return out;
}

export function monthly(rows, key, months, today) {
  const out = [];
  const t = new Date(today + 'T00:00:00Z');
  for (let i = months - 1; i >= 0; i--) {
    const first = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - i, 1));
    const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0));
    const s = stat(rows, key, iso(first), iso(last));
    out.push({ month: iso(first).slice(0, 7), avg: s.avg, sum: s.sum, days: s.days });
  }
  return out;
}

// Last 30 days against the 30 before, and against the last 365.
export function compare(rows, key, today) {
  const cur = stat(rows, key, addDays(today, -29), today);
  const prev = stat(rows, key, addDays(today, -59), addDays(today, -30));
  const year = stat(rows, key, addDays(today, -364), today);
  const total = WEEKLY_TOTAL.has(key);
  // Training totals are spread over every synced day: rest days have no value for the field.
  const pick = (s, from, to) => {
    if (!total) return s.avg;
    const synced = rows.filter((r) => r.date >= from && r.date <= to).length;
    return synced ? ((s.sum || 0) / synced) * 7 : null;
  };
  const now = pick(cur, addDays(today, -29), today);
  const before = pick(prev, addDays(today, -59), addDays(today, -30));
  const yr = pick(year, addDays(today, -364), today);
  const f = fieldInfo(key);
  const delta = now !== null && before !== null ? now - before : null;
  const good = delta === null || !f.better || Math.abs(delta) < 1e-9 ? null : (delta > 0) === (f.better === 'up');
  return { key, now, before, year: yr, delta, good, days: cur.days, perWeek: total };
}

// Plain-language findings, most useful first.
export function findings(rows, today) {
  const out = [];
  const fields = fieldsIn(rows);
  for (const key of KPI_ORDER.filter((k) => fields.includes(k))) {
    const c = compare(rows, key, today);
    const f = fieldInfo(key);
    if (c.now === null) continue;
    const unit = c.perWeek ? `${f.unit} a week` : f.unit;
    let s = `${f.label}: ${fmtNum(c.now, key)} ${unit} over the last 30 days`;
    if (c.delta !== null && Math.abs(c.delta) >= (Math.abs(c.before || 0) * 0.03 || 0.05)) s += `, ${c.delta > 0 ? 'up' : 'down'} ${fmtNum(Math.abs(c.delta), key)} on the 30 days before`;
    else if (c.before !== null) s += ', about the same as the 30 days before';
    if (c.year !== null) s += ` (12-month average ${fmtNum(c.year, key)})`;
    out.push({ text: s + '.', good: c.good });
  }
  if (fields.includes('sleep_h')) {
    const last = rows.filter((r) => r.date > addDays(today, -30) && typeof r.sleep_h === 'number');
    if (last.length) {
      const ok = last.filter((r) => r.sleep_h >= 7).length;
      out.push({ text: `Nights of 7 hours or more in the last 30 days: ${ok} of ${last.length}.`, good: ok / last.length >= 0.5 });
    }
  }
  if (fields.includes('steps')) {
    const ms = monthly(rows, 'steps', 12, today).filter((m) => m.days >= 10);
    if (ms.length >= 3) {
      const best = ms.reduce((a, b) => (b.avg > a.avg ? b : a));
      const worst = ms.reduce((a, b) => (b.avg < a.avg ? b : a));
      out.push({ text: `Most active month: ${monthName(best.month)} (${fmtNum(best.avg, 'steps')} steps a day). Least active: ${monthName(worst.month)} (${fmtNum(worst.avg, 'steps')}).`, good: null });
    }
  }
  return out;
}

function monthName(ym) {
  return new Date(ym + '-15T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

// ---------- HTML ----------
function chart(series, key, { target } = {}) {
  const W = 640; const H = 170; const L = 44; const B = 22; const T = 8;
  const vals = series.map((p) => p.value).filter((v) => v !== null);
  if (vals.length < 2) return '<p class="mms-small mms-muted">Not enough data yet.</p>';
  let lo = Math.min(...vals, target ?? Infinity); let hi = Math.max(...vals, target ?? -Infinity);
  const bars = WEEKLY_TOTAL.has(key);
  if (bars) lo = 0;
  const pad = (hi - lo) * 0.08 || 1; if (!bars) lo -= pad; hi += pad;
  const x = (i) => L + (i + 0.5) * ((W - L - 4) / series.length);
  const y = (v) => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
  const bw = Math.max(2, ((W - L - 4) / series.length) * 0.7);
  let marks = '';
  if (bars) {
    marks = series.map((p, i) => (p.value === null ? '' : `<rect x="${(x(i) - bw / 2).toFixed(1)}" y="${y(p.value).toFixed(1)}" width="${bw.toFixed(1)}" height="${(y(lo) - y(p.value)).toFixed(1)}" fill="#5B2EFF" rx="1"><title>${esc(fmtDate(p.week))}: ${esc(fmtNum(p.value, key))}</title></rect>`)).join('');
  } else {
    const segs = []; let cur = [];
    series.forEach((p, i) => { if (p.value === null) { if (cur.length) segs.push(cur); cur = []; } else cur.push(`${x(i).toFixed(1)},${y(p.value).toFixed(1)}`); });
    if (cur.length) segs.push(cur);
    marks = segs.map((s) => `<polyline points="${s.join(' ')}" fill="none" stroke="#5B2EFF" stroke-width="2" stroke-linejoin="round"/>`).join('')
      + series.map((p, i) => (p.value === null ? '' : `<circle cx="${x(i).toFixed(1)}" cy="${y(p.value).toFixed(1)}" r="2.5" fill="#5B2EFF"><title>Week of ${esc(fmtDate(p.week))}: ${esc(fmtNum(p.value, key))}</title></circle>`)).join('');
  }
  const ticks = [lo, (lo + hi) / 2, hi].map((v) => `<line x1="${L}" x2="${W - 4}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="#E2DDF2"/><text x="${L - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="#4A4560">${esc(fmtNum(v, key))}</text>`).join('');
  let months = ''; let lastM = '';
  series.forEach((p, i) => { const m = p.week.slice(0, 7); if (m !== lastM && Number(p.week.slice(8)) <= 7) { months += `<text x="${x(i).toFixed(1)}" y="${H - 6}" font-size="11" fill="#4A4560" text-anchor="middle">${esc(new Date(p.week + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }))}</text>`; } lastM = m; });
  const tgt = target !== undefined ? `<line x1="${L}" x2="${W - 4}" y1="${y(target).toFixed(1)}" y2="${y(target).toFixed(1)}" stroke="#FF6B4A" stroke-width="1.5" stroke-dasharray="5 4"/><text x="${W - 6}" y="${(y(target) - 5).toFixed(1)}" text-anchor="end" font-size="11" fill="#C93A22">target ${esc(target)}</text>` : '';
  const f = fieldInfo(key);
  return `<svg class="mms-hchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(f.label)} by week">${ticks}${tgt}${marks}${months}</svg>`;
}

function kpi(rows, key, today) {
  const f = fieldInfo(key);
  const c = compare(rows, key, today);
  const unit = c.perWeek ? `${f.unit}/week` : f.unit;
  const arrow = c.delta === null || Math.abs(c.delta) < 1e-9 ? '' : c.delta > 0 ? '▲' : '▼';
  const cls = c.good === null ? 'mms-muted' : c.good ? 'mms-good' : 'mms-warn';
  return `<div class="mms-kpi"><div class="mms-small mms-muted">${esc(f.label)}</div>
    <div class="mms-kpi-v">${esc(fmtNum(c.now, key))} <span class="mms-small">${esc(unit)}</span></div>
    <div class="mms-small ${cls}">${c.delta === null ? 'No earlier data' : `${arrow} ${esc(fmtNum(Math.abs(c.delta), key))} vs previous 30 days`}</div>
    <div class="mms-small mms-muted">12-month average ${esc(fmtNum(c.year, key))}${f.target ? ` · target ${esc(f.target)}` : ''}</div></div>`;
}

export function healthView({ rows, today, range = 365, goalsHtml = '', legacyHtml = '' }) {
  const data = rows.filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.date || '')).sort((a, b) => a.date.localeCompare(b.date));
  const ranges = [[90, '3 months'], [182, '6 months'], [365, '12 months']].map(([d, l]) => `<button type="button" class="mms-chip${range === d ? ' is-on' : ''}" data-act="h-range" data-v="${d}" aria-pressed="${range === d}">${l}</button>`).join('');
  const asOf = data.map((r) => r.dataAsOf || '').filter(Boolean).sort().pop() || (data.length ? data[data.length - 1].date : '');
  const stale = !asOf || (Date.parse(today) - Date.parse(asOf.slice(0, 10))) / DAY > 7;
  const head = `<div class="mms-hero mms-hero-row"><div><h1 class="mms-h1">Health</h1>
    <p class="mms-small ${stale ? 'mms-warn' : 'mms-muted'}">${data.length ? `${data.length} days of Apple Health data, ${esc(fmtDate(data[0].date))} to ${esc(fmtDate(data[data.length - 1].date))}. Last sync ${esc(fmtDate(asOf))}.` : 'No daily health data yet.'}${stale && data.length ? ' Open the Health sync app on your phone so new days come in.' : ''}</p></div>
    ${data.length ? `<div class="mms-chips" role="group" aria-label="Period">${ranges}</div>` : ''}</div>`;
  if (!data.length) {
    return `${head}<section class="mms-card mms-mb"><p>Figures arrive from Apple Health through healthmcp, one entry per day, and this page turns them into trends. Nothing is entered here by hand.</p><p class="mms-small mms-muted">To fill it: in a Claude chat that has healthmcp and the MMS connector, ask for "a health sync into MMS for the last 12 months". Claude calls record_health_days.</p></section>${legacyHtml}${goalsHtml}`;
  }
  const fields = fieldsIn(data);
  const from = addDays(today, -(range - 1));
  const kpis = KPI_ORDER.filter((k) => fields.includes(k)).map((k) => kpi(data, k, today)).join('');
  const found = findings(data, today);
  const groups = ['activity', 'training', 'sleep', 'heart', 'body', 'other'];
  const groupName = { activity: 'Activity', training: 'Training', sleep: 'Sleep', heart: 'Heart', body: 'Body', other: 'Other' };
  const charts = groups.map((g) => {
    const keys = fields.filter((k) => fieldInfo(k).group === g);
    if (!keys.length) return '';
    return `<section class="mms-mb"><h2 class="mms-h2">${groupName[g]}</h2><div class="mms-hcharts">${keys.map((k) => {
      const f = fieldInfo(k);
      const s = stat(data, k, from, today);
      return `<div class="mms-card"><div class="mms-hero-row" style="margin:0"><h3 class="mms-h3" style="margin:0">${esc(f.label)}</h3><span class="mms-small mms-muted">${WEEKLY_TOTAL.has(k) ? 'weekly total' : 'daily average by week'}, ${esc(f.unit)}</span></div>
        ${chart(weekly(data, k, from, today), k, { target: f.target })}
        <p class="mms-small mms-muted" style="margin:0">Period ${WEEKLY_TOTAL.has(k) ? `total ${esc(fmtNum(s.sum, k))}` : `average ${esc(fmtNum(s.avg, k))}`} · lowest day ${esc(fmtNum(s.min, k))} · highest day ${esc(fmtNum(s.max, k))} · ${s.days} days with data</p></div>`;
    }).join('')}</div></section>`;
  }).join('');
  const tableKeys = KPI_ORDER.filter((k) => fields.includes(k)).slice(0, 6);
  const months = Math.min(12, Math.ceil(range / 30));
  const rowsByMonth = monthly(data, tableKeys[0], months, today).map((m) => m.month).reverse();
  const table = `<section class="mms-card mms-mb"><h2 class="mms-h2">Month by month</h2><p class="mms-small mms-muted">Daily averages; running is a monthly total.</p><div class="mms-table-wrap"><table class="mms-table"><thead><tr><th>Month</th>${tableKeys.map((k) => `<th>${esc(fieldInfo(k).label)}</th>`).join('')}</tr></thead><tbody>${rowsByMonth.map((ym) => {
    const first = ym + '-01'; const last = iso(new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)));
    return `<tr><td>${esc(monthName(ym))}</td>${tableKeys.map((k) => { const s = stat(data, k, first, last); return `<td class="mms-num">${esc(fmtNum(WEEKLY_TOTAL.has(k) ? s.sum : s.avg, k))}</td>`; }).join('')}</tr>`;
  }).join('')}</tbody></table></div></section>`;
  return `${head}
    <section class="mms-hkpis mms-mb" aria-label="Last 30 days">${kpis}</section>
    ${found.length ? `<section class="mms-card mms-mb"><h2 class="mms-h2">What the data says</h2><ul class="mms-findings">${found.map((x) => `<li class="${x.good === null ? '' : x.good ? 'is-good' : 'is-bad'}">${esc(x.text)}</li>`).join('')}</ul></section>` : ''}
    ${charts}${table}${goalsHtml}`;
}
