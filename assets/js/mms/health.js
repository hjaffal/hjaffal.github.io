// MMS Health tab: the story of the last year, told from daily Apple Health figures
// (collection health_daily). Nothing is entered here: steps, weight and sleep come from
// Apple Health through healthmcp. Ideas taken from Oura, Whoop and Apple Health:
// a personal "usual range" band instead of population norms, then-vs-now comparisons,
// a calendar of the year, and plain findings that say what they are based on.
// Pure number functions are exported for tests (tests/unit/mms-health.test.js).

import { HEALTH_FIELDS } from './model.js';
import { esc, fmtDate } from './ui.js';

const DAY = 864e5;
const WEEKLY_TOTAL = new Set(['run_km', 'run_min', 'workout_min']);
const SPARSE = new Set(['weight_kg', 'body_fat_pct', 'vo2max']);
const STORY_ORDER = ['steps', 'weight_kg', 'sleep_h', 'resting_hr', 'hrv_ms', 'run_km', 'exercise_min', 'vo2max', 'active_kcal', 'distance_km'];
export const CHANGE_DAYS = 182; // "the last 6 months", when the lifestyle changed

export function fieldInfo(key) {
  return HEALTH_FIELDS.find((f) => f.key === key) || { key, label: key.replace(/_/g, ' '), unit: '', agg: 'avg', better: '', group: 'other' };
}
const iso = (d) => d.toISOString().slice(0, 10);
export const addDays = (dateStr, n) => iso(new Date(Date.parse(dateStr + 'T00:00:00Z') + n * DAY));
const dow = (dateStr) => new Date(dateStr + 'T00:00:00Z').getUTCDay();
export function mondayOf(dateStr) { return addDays(dateStr, -((dow(dateStr) + 6) % 7)); }
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
function round(n, key) {
  if (n === null || n === undefined || !Number.isFinite(n)) return null;
  const big = ['steps', 'active_kcal'].includes(key) || Math.abs(n) >= 1000;
  return big ? Math.round(n) : Math.round(n * 10) / 10;
}
export function fmtNum(n, key) { const r = round(n, key); return r === null ? '–' : r.toLocaleString('en-GB'); }
const shortDate = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const monthLong = (d) => new Date(d.slice(0, 7) + '-15T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' });
const monthShortYear = (ym) => new Date(ym + '-15T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
function quantile(sorted, q) {
  if (!sorted.length) return null;
  const i = (sorted.length - 1) * q; const lo = Math.floor(i); const hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}

export function fieldsIn(rows) {
  const seen = new Set();
  for (const r of rows) for (const [k, v] of Object.entries(r)) if (typeof v === 'number') seen.add(k);
  const std = HEALTH_FIELDS.map((f) => f.key).filter((k) => seen.has(k));
  return [...std, ...[...seen].filter((k) => !std.includes(k)).sort()];
}
export function valuesIn(rows, key, from, to) {
  return rows.filter((r) => r.date >= from && r.date <= to && typeof r[key] === 'number').map((r) => r[key]);
}
export function stat(rows, key, from, to) {
  const v = valuesIn(rows, key, from, to);
  if (!v.length) return { avg: null, sum: null, days: 0, min: null, max: null };
  const sum = v.reduce((a, b) => a + b, 0);
  return { avg: sum / v.length, sum, days: v.length, min: Math.min(...v), max: Math.max(...v) };
}
// Training totals are spread over all synced days (rest days carry no value): km a week.
export function level(rows, key, from, to) {
  const s = stat(rows, key, from, to);
  if (!WEEKLY_TOTAL.has(key)) return s.avg;
  const synced = rows.filter((r) => r.date >= from && r.date <= to).length;
  return synced ? ((s.sum || 0) / synced) * 7 : null;
}
export function firstDay(rows, key) { const r = rows.find((x) => typeof x[key] === 'number'); return r ? r.date : null; }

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
    out.push({ month: iso(first).slice(0, 7), from: iso(first), to: iso(last), avg: s.avg, sum: s.sum, days: s.days, min: s.min, max: s.max });
  }
  return out;
}

// Daily series with a rolling average: 7 days (needs 3 values), or 14 days for weigh-ins (needs 1).
export function rolling(rows, key, from, to) {
  const byDate = new Map(rows.map((r) => [r.date, r[key]]));
  const sparse = SPARSE.has(key);
  const win = sparse ? 14 : 7; const need = sparse ? 1 : 3;
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const w = [];
    for (let i = 0; i < win; i++) { const v = byDate.get(addDays(d, -i)); if (typeof v === 'number') w.push(v); }
    const v = byDate.get(d);
    out.push({ date: d, value: typeof v === 'number' ? v : null, avg: w.length >= need ? mean(w) : null });
  }
  return out;
}
// "Your usual range": the middle half of your own values (25th to 75th percentile).
export function usualRange(rows, key, from, to) {
  const v = valuesIn(rows, key, from, to).sort((a, b) => a - b);
  if (v.length < 14) return null;
  return { lo: quantile(v, 0.25), hi: quantile(v, 0.75), mid: quantile(v, 0.5) };
}
export function slopePerMonth(rows, key, from, to) {
  const pts = rows.filter((r) => r.date >= from && r.date <= to && typeof r[key] === 'number').map((r) => [daysBetween(from, r.date), r[key]]);
  if (pts.length < 8) return null;
  const mx = mean(pts.map((p) => p[0])); const my = mean(pts.map((p) => p[1]));
  let num = 0; let den = 0;
  for (const [x, y] of pts) { num += (x - mx) * (y - my); den += (x - mx) ** 2; }
  return den ? (num / den) * 30.44 : null;
}

// Then vs now: the 6 months before the change against the 6 months since.
// Metrics that start later (the watch) compare their first 30 days with the last 30.
export function thenVsNow(rows, key, today) {
  const split = addDays(today, -CHANGE_DAYS + 1);
  const start = firstDay(rows, key);
  if (!start) return null;
  const f = fieldInfo(key);
  let a; let b; let mode;
  if (start <= addDays(split, -60)) {
    a = { from: start > addDays(split, -CHANGE_DAYS) ? start : addDays(split, -CHANGE_DAYS), to: addDays(split, -1) };
    b = { from: split, to: today }; mode = 'change';
  } else {
    if (daysBetween(start, today) < 60) return null;
    a = { from: start, to: addDays(start, 29) }; b = { from: addDays(today, -29), to: today }; mode = 'since-start';
  }
  const before = level(rows, key, a.from, a.to); const after = level(rows, key, b.from, b.to);
  if (before === null || after === null) return null;
  const delta = after - before;
  const pct = before ? (delta / Math.abs(before)) * 100 : null;
  const good = !f.better || Math.abs(delta) < 1e-9 ? null : (delta > 0) === (f.better === 'up');
  return { key, mode, before, after, delta, pct, good, a, b, start };
}

// Average of key on days matching cond, against days that don't (cond returns null to skip).
function splitBy(rows, key, cond) {
  const yes = []; const no = [];
  for (const r of rows) { const c = cond(r); if (c === null || typeof r[key] !== 'number') continue; (c ? yes : no).push(r[key]); }
  return { yes: mean(yes), no: mean(no), ny: yes.length, nn: no.length };
}

function weightSinceChange(rows, today) {
  const first = rows.find((r) => typeof r.weight_kg === 'number' && r.date >= addDays(today, -CHANGE_DAYS + 1));
  const last = [...rows].reverse().find((r) => typeof r.weight_kg === 'number');
  return first && last && first !== last ? { first, last, delta: last.weight_kg - first.weight_kg } : null;
}

// Findings: each { kind, title, text, good, weight, basis }, ranked by weight (biggest story first).
export function insights(rows, today) {
  const out = [];
  const fields = fieldsIn(rows);
  const has = (k) => fields.includes(k);
  const byDate = new Map(rows.map((r) => [r.date, r]));
  const prev = (r) => byDate.get(addDays(r.date, -1)) || {};
  const change = addDays(today, -CHANGE_DAYS + 1);
  const since = monthLong(change);

  if (has('weight_kg')) {
    const w = weightSinceChange(rows, today);
    const s = slopePerMonth(rows, 'weight_kg', addDays(today, -89), today);
    if (w && Math.abs(w.delta) >= 0.3) {
      let text = `From ${fmtNum(w.first.weight_kg, 'weight_kg')} kg on ${shortDate(w.first.date)} to ${fmtNum(w.last.weight_kg, 'weight_kg')} kg on ${shortDate(w.last.date)}.`;
      if (s !== null && Math.abs(s) >= 0.1) {
        text += ` The last 3 months trend ${s < 0 ? 'down' : 'up'} ${fmtNum(Math.abs(s), 'weight_kg')} kg a month`;
        text += s < 0 && w.delta < 0 ? `; at that pace, about ${fmtNum(w.last.weight_kg + s * 3, 'weight_kg')} kg in 3 months (a projection, not a target).` : '.';
      }
      out.push({ kind: 'Weight', title: `${w.delta < 0 ? 'Down' : 'Up'} ${fmtNum(Math.abs(w.delta), 'weight_kg')} kg since ${since}`, text, good: w.delta < 0, weight: 4 + Math.abs(w.delta) * 1.5, basis: `${valuesIn(rows, 'weight_kg', w.first.date, today).length} weigh-ins` });
    }
  }
  if (has('steps')) {
    const tv = thenVsNow(rows, 'steps', today);
    if (tv && tv.mode === 'change' && Math.abs(tv.pct) >= 5) {
      out.push({ kind: 'Activity', title: `${tv.delta > 0 ? '+' : '−'}${fmtNum(Math.abs(tv.delta), 'steps')} steps a day since ${since}`, text: `${fmtNum(tv.after, 'steps')} a day over the last 6 months, against ${fmtNum(tv.before, 'steps')} in the 6 months before (${tv.pct > 0 ? '+' : '−'}${Math.abs(Math.round(tv.pct))}%).`, good: tv.good, weight: Math.min(10, 3 + Math.abs(tv.pct) / 5), basis: `${stat(rows, 'steps', tv.a.from, today).days} days` });
    }
    const recent = rows.filter((r) => r.date >= addDays(today, -29) && typeof r.steps === 'number');
    const early = rows.filter((r) => r.date >= addDays(change, -CHANGE_DAYS) && r.date < change && typeof r.steps === 'number');
    if (recent.length >= 20) {
      const pr = recent.filter((r) => r.steps >= 8000).length / recent.length;
      const pe = early.length >= 30 ? early.filter((r) => r.steps >= 8000).length / early.length : null;
      out.push({ kind: 'Consistency', title: `${Math.round(pr * 100)}% of recent days over 8,000 steps`, text: `Last 30 days${pe !== null ? `, against ${Math.round(pe * 100)}% in the 6 months before ${since}` : ''}. Regular days matter more than big ones.`, good: pe === null ? null : pr >= pe, weight: pe === null ? 2 : 2 + Math.abs(pr - pe) * 8, basis: `${recent.length} days` });
    }
    let best = { len: 0, end: null }; let cur = 0;
    for (const r of rows) { if (typeof r.steps === 'number' && r.steps >= 10000) { cur++; if (cur > best.len) best = { len: cur, end: r.date }; } else cur = 0; }
    if (best.len >= 5) out.push({ kind: 'Streak', title: `Longest run of 10,000-step days: ${best.len}`, text: `It ended ${best.end === today ? 'today, and is still going' : shortDate(best.end)}.${cur >= 3 && best.end !== today ? ` You are on a ${cur}-day streak now.` : ''}`, good: true, weight: 1 + best.len / 5, basis: 'the whole year' });
    const wd = [0, 1, 2, 3, 4, 5, 6].map((d) => mean(rows.filter((r) => r.date >= change && dow(r.date) === d && typeof r.steps === 'number').map((r) => r.steps)));
    if (wd.every((x) => x !== null)) {
      const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const lo = wd.indexOf(Math.min(...wd)); const hi = wd.indexOf(Math.max(...wd));
      if (wd[hi] - wd[lo] > 1500) out.push({ kind: 'Pattern', title: `${names[lo]} is your quietest day`, text: `${fmtNum(wd[lo], 'steps')} steps on average, against ${fmtNum(wd[hi], 'steps')} on ${names[hi]}s. One planned walk on ${names[lo]}s lifts the whole week.`, good: null, weight: 1 + (wd[hi] - wd[lo]) / 2000, basis: 'the last 6 months' });
    }
  }
  if (has('sleep_h')) {
    const last = rows.filter((r) => r.date >= addDays(today, -29) && typeof r.sleep_h === 'number');
    if (last.length >= 14) {
      const ok = last.filter((r) => r.sleep_h >= 7).length;
      const avg = mean(last.map((r) => r.sleep_h));
      const gap = 7 - avg;
      out.push({ kind: 'Sleep', title: `${ok} of ${last.length} nights reached 7 hours`, text: `Average ${fmtNum(avg, 'sleep_h')} h over the last ${last.length} nights${gap > 0.05 ? `, ${Math.round(gap * 60)} minutes a night short of your 7-hour goal` : ', at or above your 7-hour goal'}.`, good: gap <= 0.05, weight: 5 + Math.max(0, gap) * 3, basis: `${last.length} nights` });
    }
    if (has('steps')) {
      const s = splitBy(rows, 'sleep_h', (r) => { const p = prev(r); return typeof p.steps === 'number' ? p.steps >= 10000 : null; });
      if (s.ny >= 12 && s.nn >= 12 && Math.abs(s.yes - s.no) >= 0.2) out.push({ kind: 'Connection', title: `After active days you sleep ${s.yes > s.no ? 'longer' : 'less'}`, text: `After days of 10,000+ steps: ${fmtNum(s.yes, 'sleep_h')} h. After quieter days: ${fmtNum(s.no, 'sleep_h')} h. That is ${Math.round(Math.abs(s.yes - s.no) * 60)} minutes.`, good: s.yes > s.no, weight: 2 + Math.abs(s.yes - s.no) * 4, basis: `${s.ny + s.nn} nights` });
    }
  }
  for (const key of ['resting_hr', 'hrv_ms', 'vo2max']) {
    if (!has(key)) continue;
    const tv = thenVsNow(rows, key, today);
    if (tv && Math.abs(tv.pct) >= 3) {
      const f = fieldInfo(key);
      const why = { resting_hr: 'A falling resting heart rate usually goes with better fitness.', hrv_ms: 'Higher HRV usually goes with better recovery.', vo2max: 'Cardio fitness is one of the strongest signs of long-term health.' }[key];
      out.push({ kind: 'Heart', title: `${f.label} ${tv.delta < 0 ? 'down' : 'up'} ${fmtNum(Math.abs(tv.delta), key)} ${f.unit}`, text: `${fmtNum(tv.before, key)} → ${fmtNum(tv.after, key)} ${f.unit}, ${tv.mode === 'change' ? `the 6 months before ${since} against the 6 since` : `your first 30 days with the watch (from ${shortDate(tv.start)}) against the last 30`}.${tv.good ? ` ${why}` : ''}`, good: tv.good, weight: 3 + Math.abs(tv.pct) / 3, basis: `${stat(rows, key, tv.start, today).days} days` });
    }
  }
  if (has('hrv_ms') && has('sleep_h')) {
    const s = splitBy(rows, 'hrv_ms', (r) => (typeof r.sleep_h === 'number' ? r.sleep_h >= 7 : null));
    if (s.ny >= 10 && s.nn >= 10 && Math.abs(s.yes - s.no) >= 2) out.push({ kind: 'Connection', title: `HRV ${fmtNum(Math.abs(s.yes - s.no), 'hrv_ms')} ms ${s.yes > s.no ? 'higher' : 'lower'} after 7-hour nights`, text: `${fmtNum(s.yes, 'hrv_ms')} ms after nights of 7 hours or more, ${fmtNum(s.no, 'hrv_ms')} ms after shorter ones.`, good: s.yes > s.no, weight: 2 + Math.abs(s.yes - s.no) / 3, basis: `${s.ny + s.nn} days` });
  }
  if (has('run_km')) {
    const runs = rows.filter((r) => r.date >= change && (r.run_km || 0) > 0);
    if (runs.length) {
      const longest = runs.reduce((a, b) => (b.run_km > a.run_km ? b : a));
      const last4 = level(rows, 'run_km', addDays(today, -27), today);
      out.push({ kind: 'Training', title: `${runs.length} runs, ${fmtNum(runs.reduce((a, r) => a + r.run_km, 0), 'run_km')} km since ${since}`, text: `Longest ${fmtNum(longest.run_km, 'run_km')} km on ${shortDate(longest.date)}. Last 4 weeks: ${fmtNum(last4, 'run_km')} km a week.`, good: null, weight: 3.5, basis: `${runs.length} runs` });
    }
  }
  // This week against your usual range (the 90 days before it).
  for (const key of ['resting_hr', 'hrv_ms', 'sleep_h', 'steps']) {
    if (!has(key)) continue;
    const u = usualRange(rows, key, addDays(today, -97), addDays(today, -7));
    const wk = stat(rows, key, addDays(today, -6), today);
    if (!u || wk.days < 3) continue;
    const f = fieldInfo(key);
    const w = u.hi - u.lo;
    if (wk.avg > u.hi + w * 0.5 || wk.avg < u.lo - w * 0.5) {
      const high = wk.avg > u.hi;
      const good = f.better ? high === (f.better === 'up') : null;
      out.push({ kind: 'This week', title: `${f.label} ${high ? 'above' : 'below'} your usual range`, text: `${fmtNum(wk.avg, key)} ${f.unit} this week; usually ${fmtNum(u.lo, key)}–${fmtNum(u.hi, key)}.${key === 'resting_hr' && high ? ' A raised resting heart rate can come with stress, short sleep or a cold coming on.' : ''}`, good, weight: 8, basis: `${wk.days} days against the 90 before` });
    }
  }
  return out.filter((x) => Number.isFinite(x.weight)).sort((a, b) => b.weight - a.weight);
}
// Home page strip uses the same findings, with text = the title.
export function findings(rows, today) { return insights(rows, today).map((x) => ({ ...x, text: `${x.title}. ${x.text}` })); }

// The headline: the two biggest changes since the lifestyle change, in one sentence.
export function headline(rows, today) {
  const parts = [];
  const st = thenVsNow(rows, 'steps', today);
  if (st && st.mode === 'change' && Math.abs(st.pct) >= 5) parts.push(`walk ${fmtNum(Math.abs(st.delta), 'steps')} ${st.delta > 0 ? 'more' : 'fewer'} steps a day`);
  const w = weightSinceChange(rows, today);
  if (w && Math.abs(w.delta) >= 0.5) parts.push(`weigh ${fmtNum(Math.abs(w.delta), 'weight_kg')} kg ${w.delta < 0 ? 'less' : 'more'}`);
  const hr = thenVsNow(rows, 'resting_hr', today);
  if (parts.length < 2 && hr && Math.abs(hr.delta) >= 1.5) parts.push(`have a resting heart rate ${fmtNum(Math.abs(hr.delta), 'resting_hr')} bpm ${hr.delta < 0 ? 'lower' : 'higher'}`);
  if (!parts.length) return 'Your last 12 months in Apple Health';
  return `Since ${monthLong(addDays(today, -CHANGE_DAYS + 1))} you ${parts.join(' and ')}.`;
}

// Month chapters: the year month by month, each with what stood out.
export function chapters(rows, today) {
  const change = addDays(today, -CHANGE_DAYS + 1);
  const months = monthly(rows, 'steps', 13, today).filter((m) => rows.some((r) => r.date >= m.from && r.date <= m.to));
  const stepAvgs = months.map((m) => stat(rows, 'steps', m.from, m.to).avg).filter((x) => x !== null);
  const bestSteps = stepAvgs.length ? Math.max(...stepAvgs) : null;
  const allW = rows.filter((r) => typeof r.weight_kg === 'number');
  const minW = allW.length ? allW.reduce((a, b) => (b.weight_kg <= a.weight_kg ? b : a)) : null;
  const firstRun = rows.find((r) => (r.run_km || 0) > 0);
  const runs = rows.filter((r) => (r.run_km || 0) > 0);
  const longRun = runs.length ? runs.reduce((a, b) => (b.run_km > a.run_km ? b : a)) : null;
  const watch = firstDay(rows, 'resting_hr') || firstDay(rows, 'sleep_h');
  const inM = (d, m) => d && d >= m.from && d <= m.to;
  return months.map((m) => {
    const steps = stat(rows, 'steps', m.from, m.to).avg;
    const w = rows.filter((r) => inM(r.date, m) && typeof r.weight_kg === 'number');
    const runKm = stat(rows, 'run_km', m.from, m.to).sum;
    const sleep = stat(rows, 'sleep_h', m.from, m.to).avg;
    const notes = [];
    if (inM(change, m)) notes.push('Lifestyle change');
    if (steps !== null && steps === bestSteps) notes.push('Most active month');
    if (watch && inM(watch, m)) notes.push(`Watch from ${shortDate(watch)}`);
    if (firstRun && inM(firstRun.date, m)) notes.push(`First run ${shortDate(firstRun.date)}`);
    if (longRun && longRun !== firstRun && inM(longRun.date, m)) notes.push(`Longest run, ${fmtNum(longRun.run_km, 'run_km')} km`);
    if (minW && inM(minW.date, m) && allW.length > 2) notes.push(`Lowest weight, ${fmtNum(minW.weight_kg, 'weight_kg')} kg`);
    return { month: m.month, steps, weightEnd: w.length ? w[w.length - 1].weight_kg : null, runKm, sleep, notes, after: m.to >= change };
  });
}

// ---------- HTML ----------
const CHART_DATA = new Map();
export function chartData(id) { return CHART_DATA.get(id); }
const f1 = (n) => n.toFixed(1);

function areaChart(id, rows, key, from, to, { usual, change } = {}) {
  const f = fieldInfo(key);
  const data = rolling(rows, key, from, to);
  const avgs = data.map((d) => d.avg).filter((v) => v !== null);
  if (avgs.length < 7) return '<p class="mms-small mms-muted">Not enough data in this period. Watch figures start on the day the watch was first worn.</p>';
  const W = 760; const H = 270; const L = 50; const R = 14; const T = 18; const B = 26;
  const sparse = SPARSE.has(key);
  const raw = data.map((d) => d.value).filter((v) => v !== null);
  const isSum = f.agg === 'sum';
  const extra = [...(usual ? [usual.lo, usual.hi] : []), ...(f.target ? [f.target] : [])];
  let lo; let hi;
  if (isSum) { lo = 0; hi = Math.max(...avgs, ...extra, quantile([...raw].sort((a, b) => a - b), 0.95) || 0); }
  else { lo = Math.min(...avgs, ...extra, ...(sparse ? raw : [])); hi = Math.max(...avgs, ...extra, ...(sparse ? raw : [])); const pad = (hi - lo) * 0.15 || 1; lo -= pad; hi += pad; }
  const x = (i) => L + (i / (data.length - 1)) * (W - L - R);
  const y = (v) => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
  const base = y(lo);
  const segs = []; let cur = [];
  data.forEach((d, i) => { if (d.avg === null) { if (cur.length) segs.push(cur); cur = []; } else cur.push([x(i), y(d.avg)]); });
  if (cur.length) segs.push(cur);
  const area = segs.map((s) => `<path d="M${f1(s[0][0])},${f1(base)} ${s.map((p) => `L${f1(p[0])},${f1(p[1])}`).join(' ')} L${f1(s[s.length - 1][0])},${f1(base)} Z" fill="#5B2EFF" fill-opacity="0.08"/><polyline points="${s.map((p) => `${f1(p[0])},${f1(p[1])}`).join(' ')}" fill="none" stroke="#5B2EFF" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`).join('');
  const bw = Math.max(1, (W - L - R) / data.length - 0.8);
  const daily = data.map((d, i) => {
    if (d.value === null) return '';
    const v = Math.min(hi, Math.max(lo, d.value));
    return sparse ? `<circle cx="${f1(x(i))}" cy="${f1(y(v))}" r="2.6" fill="#1A1033" fill-opacity="0.4"/>` : `<rect x="${f1(x(i) - bw / 2)}" y="${f1(y(v))}" width="${f1(bw)}" height="${f1(Math.max(0.5, base - y(v)))}" fill="#8B6CFF" fill-opacity="0.16"/>`;
  }).join('');
  const bx = x(Math.max(0, daysBetween(from, addDays(to, -89))));
  const band = usual ? `<rect x="${f1(bx)}" width="${f1(W - R - bx)}" y="${f1(y(usual.hi))}" height="${f1(Math.max(1, y(usual.lo) - y(usual.hi)))}" fill="#D4CBFF" fill-opacity="0.55"/><line x1="${f1(bx)}" x2="${W - R}" y1="${f1(y(usual.hi))}" y2="${f1(y(usual.hi))}" stroke="#8B6CFF" stroke-width="1" stroke-dasharray="2 2"/><line x1="${f1(bx)}" x2="${W - R}" y1="${f1(y(usual.lo))}" y2="${f1(y(usual.lo))}" stroke="#8B6CFF" stroke-width="1" stroke-dasharray="2 2"/>` : '';
  const tgt = f.target ? `<line x1="${L}" x2="${W - R}" y1="${f1(y(f.target))}" y2="${f1(y(f.target))}" stroke="#C93A22" stroke-width="1.5" stroke-dasharray="5 4"/><text x="${L + 4}" y="${f1(y(f.target) - 5)}" font-size="11" fill="#C93A22">goal ${esc(f.target)} ${esc(f.unit)}</text>` : '';
  let chg = '';
  if (change && change > from && change <= to) {
    const cx = x(daysBetween(from, change));
    chg = `<line x1="${f1(cx)}" x2="${f1(cx)}" y1="${T - 6}" y2="${f1(base)}" stroke="#1A1033" stroke-width="1" stroke-dasharray="3 3"/><text x="${f1(cx + 5)}" y="${T + 4}" font-size="11" font-weight="600" fill="#1A1033">lifestyle change →</text>`;
  }
  const ticks = [0.15, 0.5, 0.85].map((q) => lo + (hi - lo) * q).map((v) => `<line x1="${L}" x2="${W - R}" y1="${f1(y(v))}" y2="${f1(y(v))}" stroke="#E2DDF2"/><text x="${L - 6}" y="${f1(y(v) + 4)}" text-anchor="end" font-size="11" fill="#4A4560">${esc(fmtNum(v, key))}</text>`).join('');
  const step = data.length > 200 ? 2 : 1;
  let mi = 0; let months = '';
  data.forEach((d, i) => { if (d.date.slice(8) === '01') { if (mi++ % step === 0) months += `<line x1="${f1(x(i))}" x2="${f1(x(i))}" y1="${f1(base)}" y2="${f1(base + 4)}" stroke="#4A4560"/><text x="${f1(x(i) + 3)}" y="${H - 7}" font-size="11" fill="#4A4560">${esc(new Date(d.date + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }))}</text>`; } });
  CHART_DATA.set(id, { key, data, L, R, W, H, T, B, lo, hi });
  return `<div class="mms-chart" data-chart="${esc(id)}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(f.label)}: each day and the ${sparse ? '14' : '7'}-day average, ${esc(shortDate(from))} to ${esc(shortDate(to))}">${band}${ticks}${daily}${area}${tgt}${chg}${months}<line class="mms-cross" x1="0" x2="0" y1="${T}" y2="${f1(base)}" stroke="#1A1033" stroke-width="1" visibility="hidden"/><circle class="mms-cross-dot" r="5" fill="#5B2EFF" stroke="#fff" stroke-width="2" visibility="hidden"/><rect class="mms-hit" x="${L}" y="0" width="${W - L - R}" height="${f1(base)}" fill="transparent"/></svg><div class="mms-tip" hidden></div></div>`;
}

// Mini area for a then-vs-now card: weekly level over the year, split at the change.
function sparkArea(rows, key, today) {
  const from = addDays(today, -363);
  const wk = weekly(rows, key, from, today).map((w) => ({ ...w, value: w.value === null ? null : WEEKLY_TOTAL.has(key) ? w.value : w.value }));
  const vals = wk.map((w) => w.value).filter((v) => v !== null);
  if (vals.length < 4) return '';
  const W = 240; const H = 48;
  const f = fieldInfo(key);
  let lo = f.agg === 'sum' ? 0 : Math.min(...vals); let hi = Math.max(...vals);
  if (hi === lo) { hi += 1; lo -= f.agg === 'sum' ? 0 : 1; }
  const x = (i) => (i / (wk.length - 1)) * W;
  const y = (v) => 4 + (H - 8) * (1 - (v - lo) / (hi - lo));
  const ci = wk.findIndex((w) => w.week >= mondayOf(addDays(today, -CHANGE_DAYS + 1)));
  const segs = []; let cur = [];
  wk.forEach((w, i) => { if (w.value === null) { if (cur.length) segs.push(cur); cur = []; } else cur.push([x(i), y(w.value), i]); });
  if (cur.length) segs.push(cur);
  const paths = segs.map((s) => `<path d="M${f1(s[0][0])},${H} ${s.map((p) => `L${f1(p[0])},${f1(p[1])}`).join(' ')} L${f1(s[s.length - 1][0])},${H} Z" fill="#5B2EFF" fill-opacity="0.12"/><polyline points="${s.map((p) => `${f1(p[0])},${f1(p[1])}`).join(' ')}" fill="none" stroke="#5B2EFF" stroke-width="1.5"/>`).join('');
  const mark = ci > 0 ? `<line x1="${f1(x(ci))}" x2="${f1(x(ci))}" y1="0" y2="${H}" stroke="#1A1033" stroke-dasharray="2 2"/>` : '';
  return `<svg class="mms-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><rect x="${ci > 0 ? f1(x(ci)) : 0}" y="0" width="${ci > 0 ? f1(W - x(ci)) : 0}" height="${H}" fill="#EEE9FF"/>${paths}${mark}</svg>`;
}

function compareCard(rows, key, today, sel) {
  const t = thenVsNow(rows, key, today);
  if (!t) return '';
  const f = fieldInfo(key);
  const unit = WEEKLY_TOTAL.has(key) ? `${f.unit} a week` : f.agg === 'sum' ? `${f.unit} a day` : f.unit;
  const arrow = Math.abs(t.delta) < 1e-9 ? '' : t.delta > 0 ? '▲' : '▼';
  const cls = t.good === null ? 'mms-muted' : t.good ? 'mms-good' : 'mms-warn';
  const word = t.good === null ? '' : t.good ? 'better' : 'worse';
  const labels = t.mode === 'change' ? ['6 months before', 'Last 6 months'] : [`First 30 days, from ${shortDate(t.start)}`, 'Last 30 days'];
  return `<button type="button" class="mms-cmp${key === sel ? ' is-on' : ''}" data-act="h-metric" data-v="${esc(key)}" aria-pressed="${key === sel}">
    <span class="mms-cmp-h"><span class="mms-b">${esc(f.label)}</span><span class="mms-small ${cls}">${t.pct !== null && Math.abs(t.pct) < 1 ? 'about the same' : `${arrow} ${esc(fmtNum(Math.abs(t.delta), key))}${t.pct !== null ? ` (${Math.abs(Math.round(t.pct))}%)` : ''} ${word}`}</span></span>
    <span class="mms-cmp-now"><span class="mms-kpi-v">${esc(fmtNum(t.after, key))}</span> <span class="mms-small mms-muted">${esc(unit)}</span></span>
    <span class="mms-small mms-muted">${esc(labels[1])}, against ${esc(fmtNum(t.before, key))} in the ${esc(labels[0].charAt(0).toLowerCase() + labels[0].slice(1))}</span>
    ${t.mode === 'change' ? sparkArea(rows, key, today) : ''}</button>`;
}

function calendar(rows, key, today) {
  const f = fieldInfo(key);
  const from = mondayOf(addDays(today, -364));
  const byDate = new Map(rows.map((r) => [r.date, r[key]]));
  const vals = valuesIn(rows, key, from, today).sort((a, b) => a - b);
  if (vals.length < 30) return '';
  const cuts = [0.2, 0.4, 0.6, 0.8].map((q) => quantile(vals, q));
  const shades = ['#EEE9FF', '#D4CBFF', '#A88FFF', '#7A55FF', '#3D1CB8'];
  const shade = (v) => shades[cuts.filter((c) => v > c).length];
  const C = 12; const G = 2; const L = 28; const T = 16;
  const weeks = Math.ceil((daysBetween(from, today) + 1) / 7);
  const change = addDays(today, -CHANGE_DAYS + 1);
  let cells = ''; let months = '';
  for (let w = 0; w < weeks; w++) {
    const wk = addDays(from, w * 7);
    const firstOfMonth = [0, 1, 2, 3, 4, 5, 6].map((d) => addDays(wk, d)).find((d) => d.slice(8) === '01');
    if (firstOfMonth) months += `<text x="${L + w * (C + G)}" y="10" font-size="10" fill="#4A4560">${esc(new Date(firstOfMonth + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }))}</text>`;
    for (let d = 0; d < 7; d++) {
      const date = addDays(wk, d);
      if (date > today) continue;
      const v = byDate.get(date);
      const has = typeof v === 'number';
      cells += `<rect x="${L + w * (C + G)}" y="${T + d * (C + G)}" width="${C}" height="${C}" rx="2" fill="${has ? shade(v) : '#fff'}" stroke="${has ? 'none' : '#E2DDF2'}" data-tip="${esc(new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }))}: ${has ? esc(fmtNum(v, key)) + ' ' + esc(f.unit) : 'no data'}"/>`;
    }
  }
  const cw = Math.floor(daysBetween(from, change) / 7);
  const chg = cw > 0 && cw < weeks ? `<line x1="${L + cw * (C + G) - 1}" x2="${L + cw * (C + G) - 1}" y1="${T - 2}" y2="${T + 7 * (C + G)}" stroke="#1A1033" stroke-width="1.2" stroke-dasharray="3 2"/>` : '';
  const dayLabels = ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].map((t, d) => (t ? `<text x="0" y="${T + d * (C + G) + 10}" font-size="10" fill="#4A4560">${t}</text>` : '')).join('');
  const W = L + weeks * (C + G); const H = T + 7 * (C + G) + 2;
  const legend = shades.map((c, i) => `<span class="mms-cal-key"><i style="background:${c}"></i>${i === 0 ? `under ${esc(fmtNum(cuts[0], key))}` : i === 4 ? `over ${esc(fmtNum(cuts[3], key))}` : `${esc(fmtNum(cuts[i - 1], key))}–${esc(fmtNum(cuts[i], key))}`}</span>`).join('');
  return `<div class="mms-chart mms-cal" data-chart="cal"><div class="mms-cal-scroll"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(f.label)} for every day of the last year">${months}${dayLabels}${cells}${chg}</svg></div><div class="mms-tip" hidden></div><p class="mms-legend">${legend}<span class="mms-cal-key"><i class="is-line"></i>lifestyle change</span></p></div>`;
}

function weekdayBars(rows, key, today) {
  const from = addDays(today, -CHANGE_DAYS + 1);
  const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const vals = [1, 2, 3, 4, 5, 6, 0].map((d) => mean(rows.filter((r) => r.date >= from && dow(r.date) === d && typeof r[key] === 'number').map((r) => r[key])));
  if (vals.some((v) => v === null)) return '';
  const max = Math.max(...vals); const min = Math.min(...vals);
  return `<div class="mms-wdays">${vals.map((v, i) => `<div class="mms-wday" title="${names[i]}: ${esc(fmtNum(v, key))} ${esc(fieldInfo(key).unit)} on average"><span class="mms-small mms-num">${esc((v / 1000).toFixed(1))}k</span><span class="mms-wday-bar"><span class="${v === min ? 'is-low' : ''}" style="height:${((v / max) * 100).toFixed(1)}%"></span></span><span class="mms-small">${names[i]}${v === min ? ' ↓' : ''}</span></div>`).join('')}</div>`;
}

function dataTable(rows, today) {
  const fields = STORY_ORDER.filter((k) => fieldsIn(rows).includes(k));
  const ms = monthly(rows, 'steps', 13, today).filter((m) => rows.some((r) => r.date >= m.from && r.date <= m.to));
  return `<details class="mms-mb"><summary class="mms-small">Show the figures as a table, month by month</summary><div class="mms-table-wrap"><table class="mms-table"><thead><tr><th>Month</th>${fields.map((k) => `<th>${esc(fieldInfo(k).label)}<br><span class="mms-small mms-muted">${esc(WEEKLY_TOTAL.has(k) ? 'km in the month' : fieldInfo(k).agg === 'sum' ? `${fieldInfo(k).unit} a day` : fieldInfo(k).unit)}</span></th>`).join('')}</tr></thead><tbody>${ms.map((m) => `<tr><td>${esc(monthShortYear(m.month))}</td>${fields.map((k) => { const s = stat(rows, k, m.from, m.to); return `<td class="mms-num">${esc(fmtNum(WEEKLY_TOTAL.has(k) ? s.sum : s.avg, k))}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div></details>`;
}

export function healthView({ rows, today: todayIn, range = 365, metric = '', goalsHtml = '', legacyHtml = '' }) {
  const data = rows.filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.date || '')).sort((a, b) => a.date.localeCompare(b.date));
  if (!data.length) {
    return `<div class="mms-hero"><h1 class="mms-h1">Health</h1></div><section class="mms-card mms-mb"><p>No daily health data yet. Figures arrive from Apple Health through healthmcp; this page turns them into a story. Nothing is entered here by hand.</p></section>${legacyHtml}${goalsHtml}`;
  }
  const lastDate = data[data.length - 1].date;
  const today = lastDate < todayIn ? lastDate : todayIn;
  const fields = fieldsIn(data);
  const asOf = data.map((r) => r.dataAsOf || '').filter(Boolean).sort().pop() || lastDate;
  const stale = daysBetween(asOf.slice(0, 10), todayIn) > 7;
  const change = addDays(today, -CHANGE_DAYS + 1);
  const story = STORY_ORDER.filter((k) => fields.includes(k));
  const sel = story.includes(metric) ? metric : story[0];
  const from = addDays(today, -(range - 1));
  const f = fieldInfo(sel);
  const usual = usualRange(data, sel, addDays(today, -89), today);
  const ins = insights(data, today);
  const ch = chapters(data, today);
  const selStat = stat(data, sel, from, today);
  const chips = [[90, '3 months'], [182, '6 months'], [365, '12 months']].map(([d, l]) => `<button type="button" class="mms-chip${range === d ? ' is-on' : ''}" data-act="h-range" data-v="${d}" aria-pressed="${range === d}">${l}</button>`).join('');
  const tabs = story.map((k) => `<button type="button" class="mms-mtab${k === sel ? ' is-on' : ''}" data-act="h-metric" data-v="${esc(k)}" aria-pressed="${k === sel}">${esc(fieldInfo(k).label)}</button>`).join('');
  const insightCards = ins.slice(0, 8).map((x) => `<article class="mms-ins ${x.good === null ? '' : x.good ? 'is-good' : 'is-bad'}"><span class="mms-ins-kind">${x.good === null ? '' : x.good ? '✓ ' : '! '}${esc(x.kind)}</span><h3>${esc(x.title)}</h3><p>${esc(x.text)}</p><span class="mms-small mms-muted">Based on ${esc(x.basis)}</span></article>`).join('');
  const chap = ch.map((c) => `<li class="mms-chap${c.after ? ' is-after' : ''}"><span class="mms-chap-m">${esc(monthShortYear(c.month))}</span><span class="mms-chap-v">${c.steps !== null ? `<b>${esc(fmtNum(c.steps, 'steps'))}</b> steps a day` : ''}${c.weightEnd !== null ? ` · ${esc(fmtNum(c.weightEnd, 'weight_kg'))} kg` : ''}${c.runKm ? ` · ${esc(fmtNum(c.runKm, 'run_km'))} km run` : ''}${c.sleep !== null ? ` · ${esc(fmtNum(c.sleep, 'sleep_h'))} h sleep` : ''}</span>${c.notes.length ? `<span class="mms-chap-n">${c.notes.map((n) => `<span class="mms-pill">${esc(n)}</span>`).join(' ')}</span>` : ''}</li>`).join('');
  const watchStart = firstDay(data, 'resting_hr') || firstDay(data, 'sleep_h');
  return `
  <div class="mms-hhero">
    <p class="mms-small mms-muted">Health · ${data.length} days from Apple Health, ${esc(fmtDate(data[0].date))} to ${esc(fmtDate(lastDate))}</p>
    <h1 class="mms-h1">${esc(headline(data, today))}</h1>
    <p class="mms-small ${stale ? 'mms-warn' : 'mms-muted'}">Last sync ${esc(fmtDate(asOf))}.${stale ? ' Open the Health sync on your phone so new days come in.' : ''} Every figure comes from Apple Health; nothing is logged here.${watchStart && watchStart > data[0].date ? ` Heart and sleep figures start ${esc(fmtDate(watchStart))}, when the watch came in.` : ''}</p>
  </div>
  <section class="mms-mb" aria-label="Then and now"><h2 class="mms-h2">Then and now</h2><p class="mms-small mms-muted">The 6 months before ${esc(monthLong(change))} against the 6 months since. Tap a card to see it in the chart.</p>
    <div class="mms-cmps">${story.map((k) => compareCard(data, k, today, sel)).join('')}</div></section>
  ${insightCards ? `<section class="mms-mb"><h2 class="mms-h2">What stands out</h2><div class="mms-inss">${insightCards}</div><p class="mms-small mms-muted">Patterns in your own data, ranked by how much they changed. Not medical advice; "connections" show what tends to happen together, not what causes what.</p></section>` : ''}
  <section class="mms-card mms-mb" id="h-chart"><div class="mms-hero-row"><div class="mms-mtabs" role="group" aria-label="Measure">${tabs}</div><div class="mms-chips" role="group" aria-label="Period">${chips}</div></div>
    <div class="mms-hero-row mms-hchart-h"><h2 class="mms-h2">${esc(f.label)} <span class="mms-small mms-muted">${esc(f.unit)}, ${SPARSE.has(sel) ? 'each weigh-in and the 14-day average' : 'each day and the 7-day average'}</span></h2>
    <span class="mms-small mms-muted">Average ${esc(fmtNum(selStat.avg, sel))} · usual range, last 90 days ${usual ? `${esc(fmtNum(usual.lo, sel))}–${esc(fmtNum(usual.hi, sel))}` : '–'} · ${selStat.days} days</span></div>
    ${areaChart('main', data, sel, from, today, { usual, change })}</section>
  ${fields.includes('steps') ? `<div class="mms-cols2 mms-mb">
    <section class="mms-card"><h2 class="mms-h2">Every day of the year</h2><p class="mms-small mms-muted">Steps each day; darker is more active. Hover a day for the figure.</p>${calendar(data, 'steps', today)}</section>
    <section class="mms-card"><h2 class="mms-h2">Your week</h2><p class="mms-small mms-muted">Average steps by weekday since ${esc(monthLong(change))}. The quietest day is in coral.</p>${weekdayBars(data, 'steps', today)}</section>
  </div>` : ''}
  <section class="mms-mb"><h2 class="mms-h2">The year, month by month</h2><ol class="mms-chaps">${chap}</ol></section>
  ${dataTable(data, today)}
  ${goalsHtml}`;
}

// Hover layer: crosshair and tooltip on the area chart, a per-cell tooltip on the calendar.
export function attachHealthHover(root) {
  root.querySelectorAll('.mms-chart[data-chart]').forEach((box) => {
    const tip = box.querySelector('.mms-tip');
    const svg = box.querySelector('svg');
    const cd = CHART_DATA.get(box.dataset.chart);
    const cross = svg.querySelector('.mms-cross'); const dot = svg.querySelector('.mms-cross-dot');
    const hide = () => { tip.hidden = true; if (cross) { cross.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); } };
    const place = (cx, cy) => { const b = box.getBoundingClientRect(); tip.hidden = false; const tw = tip.offsetWidth; tip.style.left = Math.min(b.width - tw - 4, Math.max(4, cx - b.left + 14)) + 'px'; tip.style.top = Math.max(0, cy - b.top - 56) + 'px'; };
    box.addEventListener('pointerleave', hide);
    box.addEventListener('pointermove', (e) => {
      if (cd && cross) {
        const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
        const p = pt.matrixTransform(svg.getScreenCTM().inverse());
        const i = Math.max(0, Math.min(cd.data.length - 1, Math.round(((p.x - cd.L) / (cd.W - cd.L - cd.R)) * (cd.data.length - 1))));
        const d = cd.data[i];
        const xi = cd.L + (i / (cd.data.length - 1)) * (cd.W - cd.L - cd.R);
        cross.setAttribute('x1', xi); cross.setAttribute('x2', xi); cross.setAttribute('visibility', 'visible');
        if (d.avg !== null) { dot.setAttribute('cx', xi); dot.setAttribute('cy', cd.T + (cd.H - cd.T - cd.B) * (1 - (d.avg - cd.lo) / (cd.hi - cd.lo))); dot.setAttribute('visibility', 'visible'); } else dot.setAttribute('visibility', 'hidden');
        const f = fieldInfo(cd.key);
        const a = document.createElement('span'); a.className = 'mms-tip-d';
        a.textContent = new Date(d.date + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
        const b = document.createElement('strong'); b.textContent = d.value !== null ? `${fmtNum(d.value, cd.key)} ${f.unit}` : (SPARSE.has(cd.key) ? 'No weigh-in' : 'No data');
        const c = document.createElement('span'); c.textContent = d.avg !== null ? `${SPARSE.has(cd.key) ? '14' : '7'}-day average ${fmtNum(d.avg, cd.key)}` : '';
        tip.replaceChildren(a, b, c);
        place(e.clientX, e.clientY);
        return;
      }
      const cell = e.target.closest('[data-tip]');
      if (!cell) { hide(); return; }
      tip.textContent = cell.getAttribute('data-tip');
      place(e.clientX, e.clientY);
    });
  });
}
