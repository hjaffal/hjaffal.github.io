// MMS import: reads plan-2027.md and progress-2027.md (pasted or uploaded in Settings)
// and turns them into goal and milestone records. Pure functions, no Firebase.
// Ids are fixed (g1, g1-3), so importing twice never makes duplicates.

import { STATUSES, TAGS, whenToQuarter } from './model.js';

const GOAL_AREAS = { 1: 'proofline', 2: 'advisory', 3: 'teaching', 4: 'sportops', 5: 'writing', 6: 'family' };
// Goal 6 covers two tabs. These milestone codes go to Health; the rest of goal 6 goes to Family.
// Settings lets you change the list before importing.
export const DEFAULT_HEALTH_CODES = ['G6.5', 'G6.9', 'G6.10', 'G6.11'];
const NUMBER_WORDS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, fifty: 50, hundred: 100 };

function cells(line) {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
}
function isTableRow(line) { return /^\s*\|/.test(line); }
function isDivider(line) { return /^\s*\|\s*:?-{2,}/.test(line); }
function stripMd(s) {
  return String(s || '').replace(/\[\[([^\]|]+)(\|[^\]]+)?\]\]/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').trim();
}

// plan-2027.md: "## N. Title", an intro paragraph, a "| When | Milestone | Tag |" table,
// and a "**Minimum:** ... **Stretch:** ..." line.
export function parsePlan(md) {
  const goals = [];
  let g = null;
  let inTable = false;
  for (const raw of String(md || '').split(/\r?\n/)) {
    const line = raw.trimEnd();
    const head = line.match(/^##\s+(\d+)\.\s+(.+)$/);
    if (head) {
      g = { number: Number(head[1]), title: stripMd(head[2]), intro: '', minimum: '', stretch: '', milestones: [] };
      goals.push(g);
      inTable = false;
      continue;
    }
    if (/^##\s/.test(line)) { g = null; inTable = false; continue; }
    if (!g) continue;
    if (isTableRow(line)) {
      if (isDivider(line)) { inTable = true; continue; }
      const c = cells(line);
      if (!inTable) continue; // header row
      if (c.length >= 2 && c[1]) g.milestones.push({ when: stripMd(c[0]), title: stripMd(c[1]), tag: TAGS.find((t) => t.toLowerCase() === stripMd(c[2] || '').toLowerCase()) || '' });
      continue;
    }
    inTable = false;
    const min = line.match(/\*\*Minimum:\*\*\s*(.*?)(\s*\*\*Stretch:\*\*\s*(.*))?$/);
    if (min) { g.minimum = stripMd(min[1]); g.stretch = stripMd(min[3] || ''); continue; }
    if (!g.milestones.length && !g.intro && line.trim() && !/^---/.test(line)) g.intro = stripMd(line);
  }
  return goals.filter((x) => x.milestones.length);
}

// progress-2027.md: "| ID | When | Milestone | Status | Updated | Note / evidence |" rows.
export function parseProgress(md) {
  const out = {};
  for (const line of String(md || '').split(/\r?\n/)) {
    if (!isTableRow(line) || isDivider(line)) continue;
    const c = cells(line);
    const code = (c[0] || '').toUpperCase();
    if (!/^G\d+\.\d+$/.test(code)) continue;
    const status = STATUSES.find((s) => s === (c[3] || '').toLowerCase()) || 'not started';
    out[code] = { code, when: stripMd(c[1]), title: stripMd(c[2]), status, updated: stripMd(c[4]), note: stripMd(c[5]) };
  }
  return out;
}

// "30 conversations ...", "Ten decision-maker meetings", "(count: 3 of 12)".
export function counterFrom(title, progressTitle) {
  const t = `${progressTitle || ''} ${title || ''}`;
  const count = t.match(/count:\s*(\d+)\s*of\s*(\d+)/i);
  if (count) return { current: Number(count[1]), target: Number(count[2]) };
  const first = String(title || '').match(/^(?:About\s+)?(\d+|[A-Za-z]+)\s+(\S+)/);
  if (!first) return null;
  const n = /^\d+$/.test(first[1]) ? Number(first[1]) : NUMBER_WORDS[first[1].toLowerCase()];
  if (!n || n < 5) return null;
  if (/^(k|km|h|%|€)/i.test(first[2])) return null;
  return { current: 0, target: n };
}

function areaFor(goalNumber, code, healthCodes) {
  if (goalNumber === 6) return healthCodes.includes(code) ? 'health' : 'family';
  return GOAL_AREAS[goalNumber] || 'writing';
}

// Turns both files into records. existing: { goals: [{id}], milestones: [{id}] } already in MMS.
export function buildImport(planMd, progressMd, { year = 2027, existing = {}, now = new Date().toISOString(), healthCodes = DEFAULT_HEALTH_CODES } = {}) {
  const plan = parsePlan(planMd);
  const progress = parseProgress(progressMd);
  const have = new Set([...(existing.goals || []), ...(existing.milestones || [])].map((r) => r.id));
  const goals = [];
  const milestones = [];
  for (const g of plan) {
    const gid = `g${g.number}`;
    const areaIds = g.number === 6 ? ['health', 'family'] : [GOAL_AREAS[g.number]].filter(Boolean);
    goals.push({ id: gid, exists: have.has(gid), data: { code: `G${g.number}`, title: g.title, intro: g.intro, minimum: g.minimum, stretch: g.stretch, year, order: g.number, areaIds, createdAt: now, updatedAt: now, archived: false, _source: 'ui-import' } });
    g.milestones.forEach((m, i) => {
      const code = `G${g.number}.${i + 1}`;
      const p = progress[code] || {};
      const id = `g${g.number}-${i + 1}`;
      const data = {
        code, goalId: gid, title: m.title, when: m.when, qEnd: whenToQuarter(m.when), tag: m.tag, year, order: i + 1,
        areaId: areaFor(g.number, code, healthCodes.map((c) => c.trim().toUpperCase())), status: p.status || 'not started',
        notes: p.note ? `${p.updated || 'imported'}: ${p.note}` : '', steps: [], createdAt: now, updatedAt: now, archived: false, _source: 'ui-import',
      };
      const counter = counterFrom(m.title, p.title);
      if (counter) data.counter = counter;
      milestones.push({ id, exists: have.has(id), progressFound: Boolean(progress[code]), data });
    });
  }
  const unmatched = Object.keys(progress).filter((code) => !milestones.some((m) => m.data.code === code));
  return { goals, milestones, unmatched };
}
