import { describe, it, expect } from 'vitest';
import { parsePlan, parseProgress, buildImport, counterFrom } from '../../assets/js/mms/import.js';

// Synthetic fixture in the shape of plan-2027.md and progress-2027.md (no real data).
const PLAN = `# 2027: Test plan

Intro text.

---

## 1. Launch the test company

Insurance first.

| When | Milestone | Tag |
|---|---|---|
| Q1 | Terms written down | Plan |
| Q2–Q3 | Ten client meetings | Connect |

**Minimum:** one client. **Stretch:** a repeat client.

## 6. Health and an active family

| When | Milestone | Tag |
|---|---|---|
| Monthly | One family hike, from 5 km | Execute |
| March, June, H2 | My three 10K races | Execute |
| Mar–Jun | Sleep averages 7 h a night | Execute |

## How the goals connect

| A | B |
|---|---|
| x | y |
`;

const PROGRESS = `## 1. Test

| ID | When | Milestone | Status | Updated | Note / evidence |
|---|---|---|---|---|---|
| G1.1 | Q1 | Terms | in progress | 28 Nov 2026 | Draft exists |
| G6.1 | Monthly | One family hike (count: 2 of 12) | not started | 28 Nov 2026 | |
| G9.9 | Q1 | Not in plan | done | 28 Nov 2026 | |
`;

describe('MMS import', () => {
  it('parses goals, milestones, minimum and stretch, and stops at other sections', () => {
    const goals = parsePlan(PLAN);
    expect(goals.map((g) => g.number)).toEqual([1, 6]);
    expect(goals[0]).toMatchObject({ title: 'Launch the test company', intro: 'Insurance first.', minimum: 'one client.', stretch: 'a repeat client.' });
    expect(goals[0].milestones[1]).toEqual({ when: 'Q2–Q3', title: 'Ten client meetings', tag: 'Connect' });
  });
  it('parses progress rows by code', () => {
    const p = parseProgress(PROGRESS);
    expect(p['G1.1']).toMatchObject({ status: 'in progress', note: 'Draft exists' });
    expect(Object.keys(p)).toEqual(['G1.1', 'G6.1', 'G9.9']);
  });
  it('finds counters', () => {
    expect(counterFrom('30 conversations with leaders')).toEqual({ current: 0, target: 30 });
    expect(counterFrom('Ten client meetings')).toEqual({ current: 0, target: 10 });
    expect(counterFrom('One family hike', 'One family hike (count: 2 of 12)')).toEqual({ current: 2, target: 12 });
    expect(counterFrom('First 10 km family hike')).toBeNull();
    expect(counterFrom('Sleep averages 7 h')).toBeNull();
  });
  it('builds records with fixed ids, areas, status and notes', () => {
    const r = buildImport(PLAN, PROGRESS, { existing: { goals: [{ id: 'g1' }] }, now: '2026-12-09T00:00:00Z', healthCodes: ['G6.2', 'g6.3'] });
    expect(r.goals.map((g) => [g.id, g.exists])).toEqual([['g1', true], ['g6', false]]);
    const byCode = Object.fromEntries(r.milestones.map((m) => [m.data.code, m.data]));
    expect(byCode['G1.1']).toMatchObject({ status: 'in progress', notes: '28 Nov 2026: Draft exists', areaId: 'proofline', qEnd: 1, goalId: 'g1' });
    expect(byCode['G1.2']).toMatchObject({ qEnd: 3, counter: { current: 0, target: 10 } });
    expect(byCode['G6.1'].areaId).toBe('family');
    expect(byCode['G6.1'].counter).toEqual({ current: 2, target: 12 });
    expect(byCode['G6.2'].areaId).toBe('health');
    expect(byCode['G6.3'].areaId).toBe('health');
    expect(r.unmatched).toEqual(['G9.9']);
  });
});
