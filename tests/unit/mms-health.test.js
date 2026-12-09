import { describe, it, expect } from 'vitest';
import { stat, weekly, compare, findings, mondayOf, fieldsIn, monthly } from '../../assets/js/mms/health.js';

// Synthetic data: 120 days, steps rising, sleep flat at 6.5 h, runs on Mondays.
const today = '2026-12-09';
const rows = [];
for (let i = 119; i >= 0; i--) {
  const d = new Date(Date.parse(today + 'T00:00:00Z') - i * 864e5).toISOString().slice(0, 10);
  const r = { date: d, steps: 6000 + (119 - i) * 20, sleep_h: 6.5 };
  if (new Date(d + 'T00:00:00Z').getUTCDay() === 1) r.run_km = 8;
  rows.push(r);
}

describe('MMS health analysis', () => {
  it('finds Monday and fields', () => {
    expect(mondayOf('2026-12-09')).toBe('2026-12-07');
    expect(fieldsIn(rows)).toEqual(['steps', 'run_km', 'sleep_h']);
  });
  it('averages and totals', () => {
    expect(stat(rows, 'sleep_h', '2026-12-01', '2026-12-09')).toMatchObject({ avg: 6.5, days: 9 });
    const w = weekly(rows, 'run_km', '2026-11-30', today);
    expect(w.map((x) => x.value)).toEqual([8, 8]);
    expect(monthly(rows, 'steps', 2, today).map((m) => m.month)).toEqual(['2026-11', '2026-12']);
  });
  it('compares the last 30 days with the 30 before', () => {
    const c = compare(rows, 'steps', today);
    expect(c.delta).toBeCloseTo(600, 0);
    expect(c.good).toBe(true);
    expect(compare(rows, 'sleep_h', today).good).toBeNull();
    expect(compare(rows, 'run_km', today)).toMatchObject({ perWeek: true });
    // 8 km every Monday is about 8 km a week, not 8 km a day.
    const run = compare(rows, 'run_km', today);
    expect(run.now).toBeGreaterThan(7);
    expect(run.now).toBeLessThan(10);
    // A month without runs is 0, not missing.
    const rested = rows.map((r) => (r.date > '2026-11-09' ? { ...r, run_km: undefined } : r));
    expect(compare(rested, 'run_km', today).now).toBe(0);
  });
  it('writes findings', () => {
    const f = findings(rows, today).map((x) => x.text);
    expect(f.some((t) => t.startsWith('Steps:') && t.includes('up'))).toBe(true);
    expect(f).toContain('Nights of 7 hours or more in the last 30 days: 0 of 30.');
  });
});
