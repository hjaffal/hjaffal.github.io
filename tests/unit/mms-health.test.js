import { describe, it, expect } from 'vitest';
import { stat, weekly, monthly, mondayOf, fieldsIn, level, rolling, usualRange, thenVsNow, insights, findings, headline, chapters, healthView } from '../../assets/js/mms/health.js';

// Synthetic year shaped like the real data: steps and weigh-ins all year, a change 6 months ago,
// watch figures (sleep, resting HR, HRV) only from late July, runs on Mondays since the change.
const today = '2026-12-09';
const day = (i) => new Date(Date.parse(today + 'T00:00:00Z') - i * 864e5).toISOString().slice(0, 10);
const rows = [];
for (let i = 363; i >= 0; i--) {
  const d = day(i);
  const after = i < 182;
  const r = { date: d, steps: after ? 9500 + (i % 3) * 400 : 6000 + (i % 3) * 300 };
  if (i % 7 === 0) r.weight_kg = after ? 92 - (182 - i) * 0.03 : 92;
  if (d >= '2026-07-25') { r.sleep_h = 6.4 + (i % 2) * 0.4; r.resting_hr = 62 - (138 - i) * 0.03; r.hrv_ms = 38 + (i % 2) * 6; }
  if (after && new Date(d + 'T00:00:00Z').getUTCDay() === 1) r.run_km = 8;
  rows.push(r);
}

describe('MMS health numbers', () => {
  it('basics', () => {
    expect(mondayOf('2026-12-09')).toBe('2026-12-07');
    expect(fieldsIn(rows)).toEqual(['steps', 'run_km', 'sleep_h', 'resting_hr', 'hrv_ms', 'weight_kg']);
    expect(stat(rows, 'run_km', '2026-11-30', today)).toMatchObject({ sum: 16, days: 2 });
    expect(weekly(rows, 'run_km', '2026-11-30', today).map((x) => x.value)).toEqual([8, 8]);
    expect(monthly(rows, 'steps', 2, today).map((m) => m.month)).toEqual(['2026-11', '2026-12']);
  });
  it('spreads running over every synced day, so 8 km each Monday is about 8 km a week', () => {
    const l = level(rows, 'run_km', day(27), today);
    expect(l).toBeGreaterThan(7);
    expect(l).toBeLessThan(10);
  });
  it('rolling average and usual range', () => {
    const r = rolling(rows, 'steps', day(6), today);
    expect(r).toHaveLength(7);
    expect(r[6].avg).toBeGreaterThan(9000);
    const w = rolling(rows, 'weight_kg', day(6), today);
    expect(w.every((x) => x.avg !== null)).toBe(true); // weigh-ins are weekly: 14-day window
    const u = usualRange(rows, 'steps', day(90), today);
    expect(u.lo).toBeLessThanOrEqual(u.hi);
  });
  it('compares 6 months before the change with the 6 since, and watch figures first 30 vs last 30', () => {
    const s = thenVsNow(rows, 'steps', today);
    expect(s.mode).toBe('change');
    expect(s.delta).toBeGreaterThan(3000);
    expect(s.good).toBe(true);
    const hr = thenVsNow(rows, 'resting_hr', today);
    expect(hr.mode).toBe('since-start');
    expect(hr.delta).toBeLessThan(0);
    expect(hr.good).toBe(true);
  });
});

describe('MMS health story', () => {
  it('headline names the biggest changes', () => {
    const h = headline(rows, today);
    expect(h).toMatch(/^Since June you walk .* more steps a day and weigh .* kg less\.$/);
  });
  it('ranks insights and gives each a basis', () => {
    const ins = insights(rows, today);
    expect(ins.length).toBeGreaterThan(4);
    for (const x of ins) { expect(x.title).toBeTruthy(); expect(x.basis).toBeTruthy(); }
    const kinds = ins.map((x) => x.kind);
    expect(kinds).toContain('Weight');
    expect(kinds).toContain('Sleep');
    expect(kinds).toContain('Training');
    const sleep = ins.find((x) => x.kind === 'Sleep');
    expect(sleep.good).toBe(false); // 6.6 h average is under the 7-hour goal
    expect(ins[0].weight).toBeGreaterThanOrEqual(ins[ins.length - 1].weight);
    expect(findings(rows, today)[0].text).toContain(ins[0].title);
  });
  it('chapters mark the change, the watch and the first run', () => {
    const notes = chapters(rows, today).flatMap((c) => c.notes).join(' | ');
    expect(notes).toContain('Lifestyle change');
    expect(notes).toContain('Watch from 25 Jul');
    expect(notes).toContain('First run');
  });
  it('renders without manual trackers', () => {
    const html = healthView({ rows, today, range: 365, metric: 'weight_kg' });
    expect(html).toContain('Then and now');
    expect(html).toContain('What stands out');
    expect(html).toContain('lifestyle change');
    expect(html).not.toMatch(/<form|<input/);
    expect(healthView({ rows: [], today })).toContain('No daily health data yet');
  });
});
