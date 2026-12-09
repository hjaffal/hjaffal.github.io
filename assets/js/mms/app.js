// MMS (Me Management System): the private dashboard at /MMS/.
// Owner-only: Firebase Auth (the same Google session as the newsletter admin) plus
// Firestore rules that only let jaftalks@gmail.com read and write mms/data.

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import * as M from './model.js';
import { createStore, todayIso, nowIso } from './store.js';
import { esc, fmtDate, fmtTime, daysBetween, areaName, sourceGroup, sourceLabel, typeOf, hrefOf, statusClass, bar, sparkline, LOGO } from './ui.js';
import { buildImport, DEFAULT_HEALTH_CODES } from './import.js';
import { healthView, findings, attachHealthHover } from './health.js';

const CFG = window.MMS_CONFIG || {};
const OWNER = 'jaftalks@gmail.com';
const YEAR = 2027;
const WRITABLE = ['goals', 'milestones', 'orgs', 'contacts', 'leads', 'conversations', 'next_steps', 'links', 'settings'];
const STAGE_NAMES = { new: 'New', contacted: 'Contacted', meeting: 'Meeting', proposal: 'Proposal', won: 'Won', lost: 'Lost' };

const app = initializeApp({ apiKey: CFG.apiKey, authDomain: CFG.authDomain, projectId: CFG.projectId });
const auth = getAuth(app);
const root = document.getElementById('mms-root');

let store = null;
let user = null;
const ui = {
  route: { name: 'home' },
  open: new Set(),
  filters: {},
  people: { venture: '', q: '' },
  activity: { source: '' },
  log: { picked: [], error: '', forceNew: false },
  flash: '',
  errors: {},
  undone: new Set(),
  importPreview: null,
  healthRange: 365,
  healthMetric: '',
  importText: { plan: '', progress: '', health: DEFAULT_HEALTH_CODES.join(', ') },
  admin: { agents: null, sessions: null, token: null, error: '', busy: false },
};

// ---------- data helpers ----------
const D = (c) => (store ? store.live(c) : []);
const byId = (c, id) => (store ? store.get(c, id) : null);
const now = () => new Date();
const byOrder = (a, b) => (a.order || 0) - (b.order || 0);
const goalOf = (m) => byId('goals', m.goalId);
const yearOf = (m) => (goalOf(m) || {}).year || m.year || YEAR;

function milestonesSorted() {
  const goals = Object.fromEntries(D('goals').map((g) => [g.id, g]));
  return D('milestones').slice().sort((a, b) => ((goals[a.goalId] || {}).order || 99) - ((goals[b.goalId] || {}).order || 99) || byOrder(a, b));
}
function attention(m) { return M.needsAttention(m, now(), yearOf(m)); }
function overdue(m) { return M.isOverdue(m, now(), yearOf(m)); }
function progressLabel(m) {
  if (m.status === 'done') return 'Done';
  if (m.counter && Number(m.counter.target) > 0) return `${m.counter.current || 0} of ${m.counter.target}`;
  const steps = m.steps || [];
  if (steps.length) return `${steps.filter((s) => s.done).length}/${steps.length} steps`;
  return `${M.milestoneProgress(m)}%`;
}
function parentLabel(p) {
  if (!p || !p.type) return '';
  const r = byId(M.TYPE_TO_COLLECTION[p.type], p.id);
  return r ? M.labelOf(p.type, r) : p.type;
}
function areasOf(r) { return r.areaIds || (r.areaId ? [r.areaId] : []); }
function flashThen(msg) { ui.flash = msg; setTimeout(() => { if (ui.flash === msg) { ui.flash = ''; render(); } }, 4000); }

// ---------- routing ----------
const TYPES = ['next-step', 'milestone', 'contact', 'org', 'lead', 'conversation', 'goal', 'link', 'metric'];
function parseRoute() {
  const h = decodeURIComponent(location.hash.replace(/^#/, ''));
  if (!h || h === 'home') return { name: 'home' };
  if (['milestones', 'people', 'log', 'activity', 'settings'].includes(h)) return { name: h };
  if (h.startsWith('area-')) return { name: 'area', id: h.slice(5) };
  if (h.startsWith('new-')) return { name: 'new', type: h.slice(4).replace('-', '_') };
  for (const t of TYPES) if (h.startsWith(t + '-')) return { name: 'record', type: t.replace('-', '_'), id: h.slice(t.length + 1) };
  return { name: 'home' };
}
window.addEventListener('hashchange', () => { ui.route = parseRoute(); ui.log.error = ''; render(); window.scrollTo(0, 0); });

// ---------- shell ----------
function tabs() {
  const r = ui.route;
  const items = [['#home', 'Home', r.name === 'home'], ['#milestones', 'All goals', r.name === 'milestones']]
    .concat(M.AREAS.map((a) => [`#area-${a.slug}`, a.short, r.name === 'area' && r.id === a.slug]))
    .concat([['#people', 'People', r.name === 'people' || (r.name === 'record' && ['contact', 'org', 'lead', 'conversation'].includes(r.type))], ['#activity', 'Activity', r.name === 'activity'], ['#settings', 'Settings', r.name === 'settings']]);
  return items.map(([href, label, on]) => `<a href="${href}" class="mms-tab${on ? ' is-on' : ''}"${on ? ' aria-current="page"' : ''}>${esc(label)}</a>`).join('');
}
function shell(inner) {
  const errs = Object.entries(ui.errors);
  return `<header class="mms-head"><div class="mms-wrap mms-head-in">
    <a href="#home" class="mms-brand">${LOGO}<span>MMS</span></a>
    <nav class="mms-tabs" aria-label="Sections">${tabs()}</nav>
    <a href="#log" class="mms-btn mms-btn-primary">+ Log conversation</a></div></header>
  <main class="mms-wrap mms-main" id="mms-main">
    ${errs.length ? `<div class="mms-alert" role="alert">MMS cannot read ${esc(errs.map(([c]) => c).join(', '))}: ${esc(errs[0][1])}. If this is the first run, deploy the Firestore rules (docs/mms/DEPLOY.md).</div>` : ''}
    ${ui.flash ? `<div class="mms-flash" role="status">${esc(ui.flash)}</div>` : ''}
    ${inner}</main>`;
}

// ---------- render with focus and draft-value keeping ----------
function render() {
  if (!user) return renderSignIn();
  if (!isOwner(user)) return renderNotOwner();
  const active = document.activeElement;
  const focusId = active && active.id && root.contains(active) ? active.id : '';
  const sel = focusId && 'selectionStart' in active ? [active.selectionStart, active.selectionEnd] : null;
  const drafts = {};
  root.querySelectorAll('input[id],textarea[id]').forEach((el) => {
    if (el.type === 'checkbox' || el.type === 'file' || el.dataset.bind) return;
    if (el.value !== el.defaultValue) drafts[el.id] = el.value;
  });
  let html;
  try { html = shell(store && store.ready() ? view() : '<p class="mms-muted">Loading your data…</p>'); }
  catch (e) { console.error(e); html = shell(`<div class="mms-alert">Something broke while drawing this page: ${esc(e.message)}</div>`); }
  root.innerHTML = html;
  for (const [id, v] of Object.entries(drafts)) { const el = document.getElementById(id); if (el) el.value = v; }
  if (focusId) {
    const el = document.getElementById(focusId);
    if (el) { el.focus(); if (sel && el.setSelectionRange) { try { el.setSelectionRange(sel[0], sel[1]); } catch (e) { /* not a text field */ } } }
  }
  if (ui.route.name === 'log') renderMatches();
  if (root.querySelector('.mms-chart[data-chart]')) attachHealthHover(root);
}

function view() {
  const r = ui.route;
  if (r.name === 'home') return homeView();
  if (r.name === 'milestones') return milestonesView('all');
  if (r.name === 'area') return M.AREAS.some((a) => a.slug === r.id) ? milestonesView(r.id) : notFound();
  if (r.name === 'people') return peopleView();
  if (r.name === 'log') return logView();
  if (r.name === 'activity') return activityView();
  if (r.name === 'settings') return settingsView();
  if (r.name === 'new') return newRecordView(r.type);
  if (r.name === 'record') return recordView(r.type, r.id);
  return notFound();
}
const notFound = () => '<h1 class="mms-h1">Not found</h1><p><a href="#home">Back to Home</a></p>';

// ---------- Home ----------
function homeView() {
  const ms = D('milestones').filter((m) => m.status !== 'dropped');
  const done = ms.filter((m) => m.status === 'done').length;
  const att = ms.filter(attention);
  const cq = M.currentQuarter(now(), YEAR);
  let finding;
  if (!ms.length) finding = 'No goals yet. Import your 2027 plan in Settings.';
  else if (cq === 0) {
    const q1 = ms.filter((m) => M.quarterEnd(m) === 1);
    const started = q1.filter((m) => m.status !== 'not started').length;
    finding = `${q1.length} milestone${q1.length === 1 ? ' is' : 's are'} due in Q1. ${started} ${started === 1 ? 'is' : 'are'} under way.`;
  } else finding = att.length ? `${att.length} milestone${att.length === 1 ? '' : 's'} need${att.length === 1 ? 's' : ''} attention. ${done} of ${ms.length} done.` : `Nothing needs attention. ${done} of ${ms.length} done.`;

  return `<div class="mms-hero"><h1 class="mms-h1">${esc(finding)}</h1>
    <p class="mms-muted">${YEAR} plan, ${ms.length} milestones. ${att.length ? `<a href="#milestones" data-act="filter-attention">Show what needs attention</a>` : ''}</p></div>
  ${goalsList()}
  <section class="mms-grid" aria-label="Insights">${plannedCard(ms, done)}${areaCard()}${counterCard(ms)}${activityCard()}</section>
  <div class="mms-cols">
    <section class="mms-card"><h2 class="mms-h2">Next steps due</h2><p class="mms-muted mms-small">Overdue and the next 14 days</p>${dueList()}</section>
    <section class="mms-card"><h2 class="mms-h2">New from Claude and agents</h2><p class="mms-muted mms-small">Last 14 days. Undo puts the record back as it was.</p>${agentFeed()}</section>
  </div>
  ${healthStrip()}`;
}

function goalsList() {
  const all = milestonesSorted().filter((m) => m.status !== 'dropped');
  const cards = D('goals').slice().sort(byOrder).map((g) => {
    const ms = all.filter((m) => m.goalId === g.id);
    const p = M.goalProgress(ms);
    const nextUp = ms.filter((m) => m.status !== 'done').sort((a, b) => M.quarterEnd(a) - M.quarterEnd(b))[0];
    const step = nextUp && (nextUp.steps || []).find((s) => !s.done);
    return `<a class="mms-gcard" href="#goal-${esc(g.id)}">${ring(p, 56)}
      <div class="mms-gcard-b"><span class="mms-code">${esc(g.code)}</span><h3>${esc(g.title)}</h3>
      <span class="mms-segs" aria-label="${ms.length} milestones by status">${ms.map((m) => `<i class="${statusClass(m.status)}" title="${esc(m.code)} ${esc(m.status || 'not started')}"></i>`).join('')}</span>
      ${nextUp ? `<span class="mms-small"><span class="mms-muted">Next up:</span> ${esc(nextUp.code)} ${esc(step ? step.text : nextUp.title)}</span>` : ''}</div></a>`;
  }).join('');
  return cards ? `<section class="mms-mb"><h2 class="mms-h2">Your six goals</h2><div class="mms-gcards">${cards}</div><p class="mms-legend"><i class="sw sw-violet"></i> done <i class="sw sw-soft"></i> in progress <i class="sw sw-coral"></i> at risk <i class="sw sw-rule"></i> not started</p></section>` : '';
}
function plannedCard(ms, done) {
  const total = ms.length || 1;
  const rows = [1, 2, 3, 4].map((q) => {
    const planned = ms.filter((m) => M.quarterEnd(m) <= q).length;
    return `<div class="mms-plan-row"><span class="mms-b">Q${q}</span><span class="mms-plan-bar"><span class="plan" style="width:${(planned / total) * 100}%"></span><span class="done" style="width:${(done / total) * 100}%"></span></span><span class="mms-num">${planned}</span></div>`;
  }).join('');
  return `<div class="mms-card"><h2 class="mms-h2">Planned vs done</h2><p class="mms-muted mms-small">Milestones due by each quarter end, against milestones done today</p>${rows}
    <p class="mms-legend"><i class="sw sw-lilac"></i> due by quarter end <i class="sw sw-violet"></i> done (${done})</p></div>`;
}
function areaCard() {
  const rows = M.AREAS.map((a) => {
    const ms = D('milestones').filter((m) => m.areaId === a.slug && m.status !== 'dropped');
    const n = ms.length || 1;
    const c = (s) => ms.filter((m) => m.status === s).length;
    const d = c('done'); const ip = c('in progress'); const rk = c('at risk');
    return `<a class="mms-area-row" href="#area-${a.slug}"><span class="mms-b">${esc(a.short)}</span><span class="mms-stack"><span class="done" style="width:${(d / n) * 100}%"></span><span class="ip" style="width:${(ip / n) * 100}%"></span><span class="risk" style="width:${(rk / n) * 100}%"></span></span><span class="mms-num">${d}/${ms.length}${rk ? ` · ${rk} at risk` : ''}</span></a>`;
  }).join('');
  return `<div class="mms-card"><h2 class="mms-h2">Status by area</h2><p class="mms-muted mms-small">Click an area to open its tab</p>${rows}
    <p class="mms-legend"><i class="sw sw-violet"></i> done <i class="sw sw-soft"></i> in progress <i class="sw sw-coral"></i> at risk <i class="sw sw-rule"></i> not started</p></div>`;
}
function paceFraction(m) {
  // Where a steady pace from 1 January to the milestone's quarter end puts it today.
  const y = yearOf(m);
  const start = new Date(y, 0, 1);
  const end = new Date(y, M.quarterEnd(m) * 3, 0, 23, 59);
  const t = now();
  if (t <= start) return 0;
  if (t >= end) return 1;
  return (t - start) / (end - start);
}
function counterCard(ms) {
  const cs = ms.filter((m) => m.counter && Number(m.counter.target) > 0);
  const rows = cs.map((m) => {
    const cur = Number(m.counter.current || 0); const tg = Number(m.counter.target);
    const pace = paceFraction(m);
    const behind = cur / tg < pace - 0.1;
    return `<a class="mms-ctr-row" href="#milestone-${esc(m.id)}"><span class="mms-ctr-top"><span class="mms-b">${esc(m.code)} ${esc(m.title.slice(0, 48))}${m.title.length > 48 ? '…' : ''}</span><span class="mms-num${behind ? ' mms-warn' : ''}">${cur} of ${tg}${behind ? ', behind pace' : ''}</span></span>
      <span class="mms-ctr-bar"><span class="fill" style="width:${Math.min(100, (cur / tg) * 100)}%"></span><span class="tick" style="left:${pace * 100}%"></span></span></a>`;
  }).join('');
  return `<div class="mms-card"><h2 class="mms-h2">Counted milestones vs pace</h2><p class="mms-muted mms-small">Bar is the count. The tick is where a steady pace puts you today.</p>${rows || '<p class="mms-muted">No counted milestones yet.</p>'}</div>`;
}
function weekStart(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
function activityCard() {
  const weeks = [];
  const w0 = weekStart(now());
  for (let i = 7; i >= 0; i--) { const s = new Date(w0); s.setDate(s.getDate() - i * 7); weeks.push({ s, you: 0, claude: 0, agent: 0 }); }
  for (const a of store.data.activity) {
    const t = new Date(a.time);
    const w = weeks.find((x, i) => t >= x.s && (i === weeks.length - 1 || t < weeks[i + 1].s));
    const g = sourceGroup(a.source);
    if (w && g !== 'system') w[g]++;
  }
  const max = Math.max(1, ...weeks.map((w) => w.you + w.claude + w.agent));
  const cols = weeks.map((w) => {
    const h = (n) => (n / max) * 100;
    return `<div class="mms-wk" title="${esc(fmtDate(w.s.toISOString()))}: you ${w.you}, Claude ${w.claude}, agents ${w.agent}"><span class="mms-wk-col"><span class="agent" style="height:${h(w.agent)}%"></span><span class="claude" style="height:${h(w.claude)}%"></span><span class="you" style="height:${h(w.you)}%"></span></span><span class="mms-wk-l">${w.s.getDate()}/${w.s.getMonth() + 1}</span></div>`;
  }).join('');
  return `<div class="mms-card"><h2 class="mms-h2">Activity per week</h2><p class="mms-muted mms-small">Changes made by you, Claude and agents, last 8 weeks</p><div class="mms-wks">${cols}</div>
    <p class="mms-legend"><i class="sw sw-violet"></i> you <i class="sw sw-soft"></i> Claude <i class="sw sw-coral"></i> agents</p></div>`;
}
function nextStepRow(s) {
  const t = todayIso();
  const late = s.dueDate && s.dueDate < t && !s.done;
  return `<li class="mms-ns${s.done ? ' is-done' : ''}"><label><input type="checkbox" data-change="ns-done" data-id="${esc(s.id)}"${s.done ? ' checked' : ''}> <span>${esc(s.title)}</span></label>
    <span class="mms-small mms-muted">${s.parent ? `<a href="${hrefOf(s.parent.type, s.parent.id)}">${esc(parentLabel(s.parent))}</a> · ` : ''}${s.whoseMove === 'theirs' ? 'their move · ' : ''}<span class="${late ? 'mms-warn' : ''}">${s.dueDate ? (late ? 'overdue, ' : '') + fmtDate(s.dueDate) : 'no date'}</span></span></li>`;
}
function dueList() {
  const limit = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
  const steps = D('next_steps').filter((s) => !s.done && s.dueDate && s.dueDate <= limit).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const undated = D('next_steps').filter((s) => !s.done && !s.dueDate).length;
  return (steps.length ? `<ul class="mms-list">${steps.map(nextStepRow).join('')}</ul>` : '<p class="mms-muted">Nothing due in the next 14 days.</p>') + (undated ? `<p class="mms-small mms-muted">${undated} open step${undated === 1 ? '' : 's'} without a date.</p>` : '');
}
function isUndone(a) {
  if (ui.undone.has(a.id) || a.undone) return true;
  return store.data.activity.some((x) => x.docId === a.docId && x.collection === a.collection && x.source === 'ui-undo' && x.time > a.time);
}
function activityLabel(a) {
  const r = a.after || a.before || {};
  return M.labelOf(typeOf(a.collection), r) || a.docId;
}
function activityRow(a, withSource = true) {
  const type = typeOf(a.collection);
  const canUndo = WRITABLE.includes(a.collection) && a.collection !== 'settings' && !isUndone(a) && (a.before || a.action === 'create');
  const verb = { create: 'added', update: 'changed', archive: 'archived', restore: 'restored', delete: 'deleted' }[a.action] || a.action;
  const changed = a.action === 'update' && a.changed && a.changed.length ? ` (${esc(a.changed.slice(0, 4).join(', '))})` : '';
  return `<li class="mms-act${isUndone(a) ? ' is-undone' : ''}"><div><span class="mms-pill">${esc(type.replace('_', ' '))}</span> <a href="${hrefOf(type, a.docId)}">${esc(activityLabel(a))}</a> <span class="mms-muted">${esc(verb)}${changed}</span></div>
    <div class="mms-small mms-muted">${withSource ? esc(sourceLabel(a.source)) + ' · ' : ''}${esc(fmtTime(a.time))}${isUndone(a) ? ' · undone' : ''}
    ${canUndo ? ` <button type="button" class="mms-link-btn" data-act="undo" data-id="${esc(a.id)}">Undo</button>` : ''}</div></li>`;
}
function agentFeed() {
  const since = new Date(Date.now() - 14 * 864e5).toISOString();
  const items = store.data.activity.filter((a) => ['agent', 'claude'].includes(sourceGroup(a.source)) && a.time >= since).slice(0, 10);
  return items.length ? `<ul class="mms-list">${items.map((a) => activityRow(a)).join('')}</ul><p class="mms-small"><a href="#activity">All activity</a></p>` : '<p class="mms-muted">Nothing new from Claude or agents.</p>';
}
function healthRows() { return store.data.health_daily || []; }
function healthStrip() {
  const rows = healthRows();
  if (rows.length) {
    const f = findings(rows.slice().sort((a, b) => String(a.date).localeCompare(String(b.date))), todayIso()).slice(0, 3);
    return `<section class="mms-card mms-mt"><h2 class="mms-h2">Health: what stands out</h2><ul class="mms-findings">${f.map((x) => `<li class="${x.good === null ? '' : x.good ? 'is-good' : 'is-bad'}">${esc(x.text)}</li>`).join('')}</ul><p class="mms-small"><a href="#area-health">Open Health</a></p></section>`;
  }
  return '';
}


// ---------- goals and milestones ----------
function filtersFor(key) {
  if (!ui.filters[key]) ui.filters[key] = { q: '', area: '', due: '', tag: '', status: '' };
  return ui.filters[key];
}
function applyFilters(list, f) {
  const q = M.normalizeName(f.q);
  return list.filter((m) => {
    if (f.area && m.areaId !== f.area) return false;
    if (f.due && M.quarterEnd(m) > Number(f.due)) return false;
    if (f.tag && m.tag !== f.tag) return false;
    if (f.status === 'attention' && !attention(m)) return false;
    if (f.status && f.status !== 'attention' && m.status !== f.status) return false;
    if (q && !M.normalizeName([m.code, m.title, m.notes, m.when].join(' ')).includes(q)) return false;
    return true;
  });
}
function filterBar(key, all, shown) {
  const f = filtersFor(key);
  const opt = (v, label, cur) => `<option value="${esc(v)}"${String(cur) === String(v) ? ' selected' : ''}>${esc(label)}</option>`;
  const chips = [['', 'All'], ...M.STATUSES.map((s) => [s, s[0].toUpperCase() + s.slice(1)]), ['attention', 'Needs attention']]
    .map(([v, l]) => `<button type="button" class="mms-chip${f.status === v ? ' is-on' : ''}" data-act="f-status" data-key="${esc(key)}" data-v="${esc(v)}" aria-pressed="${f.status === v}">${esc(l)}</button>`).join('');
  const dirty = f.q || f.area || f.due || f.tag || f.status;
  return `<div class="mms-filters" role="search">
    <input type="search" id="f-q-${esc(key)}" data-bind="q" data-key="${esc(key)}" value="${esc(f.q)}" placeholder="Search milestones" aria-label="Search milestones">
    ${key === 'all' ? `<select data-change="filter" data-f="area" data-key="${esc(key)}" aria-label="Area">${opt('', 'All areas', f.area)}${M.AREAS.map((a) => opt(a.slug, a.short, f.area)).join('')}</select>` : ''}
    <select data-change="filter" data-f="due" data-key="${esc(key)}" aria-label="Due by">${opt('', 'Due any time', f.due)}${[1, 2, 3, 4].map((q) => opt(q, `Due by Q${q}`, f.due)).join('')}</select>
    <select data-change="filter" data-f="tag" data-key="${esc(key)}" aria-label="Type">${opt('', 'All types', f.tag)}${M.TAGS.map((t) => opt(t, t, f.tag)).join('')}</select>
    <div class="mms-chips">${chips}</div>
    <span class="mms-small mms-muted">Showing ${shown} of ${all}</span>${dirty ? ` <button type="button" class="mms-link-btn" data-act="f-clear" data-key="${esc(key)}">Clear filters</button>` : ''}</div>`;
}
function goalHeader(g, ms) {
  const live = ms.filter((m) => m.status !== 'dropped');
  const p = M.goalProgress(ms);
  const c = (st) => live.filter((m) => (m.status || 'not started') === st).length;
  const cq = Math.max(1, M.currentQuarter(now(), YEAR));
  const lanes = [1, 2, 3, 4].map((q) => `<div class="mms-lane${q === cq && M.currentQuarter(now(), YEAR) ? ' is-now' : ''}"><span class="mms-lane-h">Q${q}</span>${live.filter((m) => M.quarterEnd(m) === q).map((m) => `<a class="mms-chipm ${statusClass(m.status)}" href="#milestone-${esc(m.id)}" title="${esc(m.code)} ${esc(m.title)} · ${esc(m.status || 'not started')} · ${M.milestoneProgress(m)}%"><b>${esc(m.code)}</b><span>${esc(m.title.length > 34 ? m.title.slice(0, 32) + '…' : m.title)}</span></a>`).join('')}</div>`).join('');
  return `<section class="mms-goal">
    <div class="mms-goal-head">${ring(p, 56)}
      <div><span class="mms-code">${esc(g.code)}</span><h2 class="mms-h2"><a href="#goal-${esc(g.id)}">${esc(g.title)}</a></h2>
      <p class="mms-small mms-muted">${live.length} milestones · ${c('done')} done · ${c('in progress')} in progress${c('at risk') ? ` · <span class="mms-warn">${c('at risk')} at risk</span>` : ''} · ${c('not started')} not started</p></div></div>
    ${g.minimum || g.stretch ? `<dl class="mms-goal-meta">${g.minimum ? `<div><dt>Minimum</dt><dd>${esc(g.minimum)}</dd></div>` : ''}${g.stretch ? `<div><dt>Stretch</dt><dd>${esc(g.stretch)}</dd></div>` : ''}</dl>` : ''}
    <div class="mms-lanes" aria-label="Milestones by the quarter they are due">${lanes}</div></section>`;
}
function healthPage() {
  const ms = milestonesSorted().filter((m) => m.areaId === 'health');
  const goalsHtml = ms.length ? `<section class="mms-mt"><h2 class="mms-h2">Health milestones in the 2027 plan</h2><div class="mms-ms-list">${ms.map(milestoneCard).join('')}</div></section>` : '';
  return healthView({ rows: healthRows(), today: todayIso(), range: ui.healthRange, metric: ui.healthMetric, goalsHtml });
}
function milestonesView(key) {
  if (key === 'health') return healthPage();
  const area = key === 'all' ? null : M.AREAS.find((a) => a.slug === key);
  const base = milestonesSorted().filter((m) => !area || m.areaId === area.slug);
  const f = filtersFor(key);
  const shown = applyFilters(base, f);
  const goals = D('goals').slice().sort(byOrder).filter((g) => base.some((m) => m.goalId === g.id));
  const blocks = goals.map((g) => {
    const mine = base.filter((m) => m.goalId === g.id);
    const vis = shown.filter((m) => m.goalId === g.id);
    return `${goalHeader(g, mine)}${vis.length ? `<div class="mms-ms-list">${vis.map(milestoneCard).join('')}</div>` : '<p class="mms-muted mms-small">No milestones match the filters.</p>'}`;
  }).join('');
  const orphan = shown.filter((m) => !byId('goals', m.goalId));
  const extra = area ? areaExtras(area) : '';
  return `<div class="mms-hero"><h1 class="mms-h1">${esc(area ? area.name : 'All goals')}</h1></div>
    ${base.length ? filterBar(key, base.length, shown.length) : `<p class="mms-muted">No milestones here yet. ${D('goals').length ? '' : 'Import your plan in <a href="#settings">Settings</a>.'}</p>`}
    ${blocks}${orphan.length ? `<div class="mms-ms-list">${orphan.map(milestoneCard).join('')}</div>` : ''}${extra}`;
}
function areaExtras(area) {
  const leads = D('leads').filter((l) => l.venture === area.slug && !['won', 'lost'].includes(l.stage));
  const convs = D('conversations').filter((c) => areasOf(c).includes(area.slug)).sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 6);
  const steps = D('next_steps').filter((s) => !s.done && areasOf(s).includes(area.slug)).sort((a, b) => String(a.dueDate || '9').localeCompare(String(b.dueDate || '9'))).slice(0, 8);
  if (!leads.length && !convs.length && !steps.length) return '';
  return `<div class="mms-cols mms-mt">
    <section class="mms-card"><h2 class="mms-h2">Open leads</h2>${leads.length ? `<ul class="mms-list">${leads.map(leadLine).join('')}</ul>` : '<p class="mms-muted">None.</p>'}
      <h2 class="mms-h2 mms-mt">Next steps</h2>${steps.length ? `<ul class="mms-list">${steps.map(nextStepRow).join('')}</ul>` : '<p class="mms-muted">None.</p>'}</section>
    <section class="mms-card"><h2 class="mms-h2">Recent conversations</h2>${convs.length ? `<ul class="mms-list">${convs.map(convLine).join('')}</ul>` : '<p class="mms-muted">None.</p>'}</section></div>`;
}
function statusSelect(m) {
  return `<select class="mms-status ${statusClass(m.status)}" data-change="ms-status" data-id="${esc(m.id)}" aria-label="Status of ${esc(m.code)}">${M.STATUSES.map((s) => `<option${s === (m.status || 'not started') ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select>`;
}
function ring(p, size) {
  const r = size / 2 - 5; const c = 2 * Math.PI * r;
  return `<svg class="mms-ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${p}% done"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#EEE9FF" stroke-width="7"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#5B2EFF" stroke-width="7" stroke-linecap="round" stroke-dasharray="${((p / 100) * c).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"${p ? '' : ' visibility="hidden"'}/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" font-family="Space Grotesk, Arial, sans-serif" font-weight="700" font-size="${size > 70 ? 20 : 14}" fill="#1A1033">${p}%</text></svg>`;
}
function stepDots(steps) {
  if (!steps.length) return '';
  return `<span class="mms-dots" aria-hidden="true">${steps.map((s) => `<i class="${s.done ? 'on' : ''}"></i>`).join('')}</span>`;
}
function stepList(m, big) {
  const id = esc(m.id);
  const steps = m.steps || [];
  return `<ol class="mms-steps${big ? ' is-big' : ''}">${steps.map((s, i) => `<li class="${s.done ? 'is-done' : ''}"><label><input type="checkbox" data-change="step" data-id="${id}" data-i="${i}"${s.done ? ' checked' : ''}><span>${esc(s.text)}</span></label><button type="button" class="mms-x" data-act="step-del" data-id="${id}" data-i="${i}" aria-label="Remove step">×</button></li>`).join('')}</ol>
    <form class="mms-inline mms-step-add" data-form="step-add" data-id="${id}"><input name="text" id="step-new-${id}" placeholder="Add a step" aria-label="New step" required><button class="mms-btn">Add</button></form>`;
}
function counterBlock(m) {
  if (!m.counter || !(Number(m.counter.target) > 0)) return '';
  const id = esc(m.id); const cur = Number(m.counter.current || 0); const tg = Number(m.counter.target);
  return `<div class="mms-counter"><button type="button" class="mms-btn" data-act="ctr" data-id="${id}" data-d="-1" aria-label="Minus one">−</button><span><strong class="mms-num">${esc(cur)}</strong> <span class="mms-muted">of ${esc(tg)}</span></span><button type="button" class="mms-btn" data-act="ctr" data-id="${id}" data-d="1" aria-label="Plus one">+</button><span class="mms-ctr-bar"><span class="fill" style="width:${Math.min(100, (cur / tg) * 100)}%"></span><span class="tick" style="left:${paceFraction(m) * 100}%"></span></span></div>`;
}
function milestoneCard(m, forceOpen) {
  const open = forceOpen === true || ui.open.has(m.id);
  const steps = m.steps || [];
  const next = steps.find((s) => !s.done);
  const flag = m.status === 'done' || m.status === 'dropped' ? '' : overdue(m) ? '<span class="mms-flag">Overdue</span>' : attention(m) ? '<span class="mms-flag">Needs attention</span>' : '';
  const p = M.milestoneProgress(m);
  return `<article class="mms-ms ${statusClass(m.status)}${open ? ' is-open' : ''}" id="ms-${esc(m.id)}">
    <div class="mms-ms-grid">
      <div class="mms-ms-main">
        <div class="mms-ms-top"><span class="mms-code">${esc(m.code)}</span><span class="mms-muted">${esc(m.when || '')}</span>${m.tag ? `<span class="mms-pill">${esc(m.tag)}</span>` : ''}${m.areaId && ui.route.name !== 'area' ? `<span class="mms-pill mms-pill-soft">${esc(areaName(m.areaId))}</span>` : ''}${flag}</div>
        <h3 class="mms-ms-title"><a href="#milestone-${esc(m.id)}">${esc(m.title)}</a></h3>
        ${m.status !== 'done' && m.status !== 'dropped' && next ? `<p class="mms-ms-next"><span class="mms-muted">Next:</span> ${esc(next.text)}</p>` : ''}
      </div>
      <div class="mms-ms-side">
        <div class="mms-ms-prog"><span class="mms-num mms-b">${p}%</span>${stepDots(steps)}<span class="mms-small mms-muted">${esc(progressLabel(m))}</span></div>
        <div class="mms-ms-acts">${statusSelect(m)}${forceOpen === true ? '' : `<button type="button" class="mms-btn mms-btn-quiet" data-act="toggle" data-id="${esc(m.id)}" aria-expanded="${open}">${open ? 'Close' : steps.length ? 'Steps' : 'Add steps'}</button>`}</div>
      </div>
    </div>
    ${open && forceOpen !== true ? `<div class="mms-ms-open">${counterBlock(m)}${stepList(m)}<p class="mms-small"><a href="#milestone-${esc(m.id)}">Open the milestone for notes, links and history</a></p></div>` : ''}</article>`;
}
function linksBlock(links, ptype, pid) {
  return `${links.length ? `<ul class="mms-list">${links.map((l) => `<li><a href="${esc(/^https?:\/\//i.test(l.url) ? l.url : '#')}" target="_blank" rel="noopener noreferrer">${esc(l.title || l.url)}</a> <span class="mms-pill mms-pill-soft">${esc(l.kind || 'web')}</span> <button type="button" class="mms-x" data-act="archive-quiet" data-type="link" data-id="${esc(l.id)}" aria-label="Remove link">×</button></li>`).join('')}</ul>` : ''}
    <form class="mms-inline" data-form="link-new" data-ptype="${esc(ptype)}" data-pid="${esc(pid)}"><input name="title" id="lt-${esc(ptype)}-${esc(pid)}" placeholder="Title" aria-label="Link title"><input name="url" id="lu-${esc(ptype)}-${esc(pid)}" type="url" placeholder="https://" aria-label="Link URL" required><button class="mms-btn">Add link</button></form>`;
}
function stepsBlock(steps, ptype, pid) {
  const open = steps.filter((s) => !s.done).sort((a, b) => String(a.dueDate || '9').localeCompare(String(b.dueDate || '9')));
  const done = steps.filter((s) => s.done);
  return `${open.length ? `<ul class="mms-list">${open.map(nextStepRow).join('')}</ul>` : '<p class="mms-small mms-muted">No open next steps.</p>'}
    ${done.length ? `<details><summary class="mms-small">${done.length} done</summary><ul class="mms-list">${done.map(nextStepRow).join('')}</ul></details>` : ''}
    <form class="mms-inline" data-form="ns-new" data-ptype="${esc(ptype)}" data-pid="${esc(pid)}"><input name="title" id="ns-${esc(ptype)}-${esc(pid)}" placeholder="Next step" aria-label="Next step" required><input name="dueDate" type="date" id="nsd-${esc(ptype)}-${esc(pid)}" aria-label="Due date"><select name="whoseMove" aria-label="Whose move"><option value="mine">My move</option><option value="theirs">Their move</option></select><button class="mms-btn">Add</button></form>`;
}

// ---------- people ----------
function leadLine(l) {
  const org = byId('orgs', l.orgId);
  return `<li><a href="#lead-${esc(l.id)}">${esc(l.title)}</a> <span class="mms-small mms-muted">${esc(STAGE_NAMES[l.stage] || l.stage)}${org ? ' · ' + esc(org.name) : ''}${l.valueEur ? ' · €' + esc(Number(l.valueEur).toLocaleString('en-GB')) : ''}${l.nextStepDate ? ' · next ' + esc(fmtDate(l.nextStepDate)) : ''}</span></li>`;
}
function convLine(c) {
  return `<li><a href="#conversation-${esc(c.id)}">${esc(fmtDate(c.date))} · ${esc(c.type)}</a> <span class="mms-small">${esc((c.contactNames || []).join(', '))}</span><div class="mms-small mms-muted">${esc(String(c.summary || '').slice(0, 140))}${String(c.summary || '').length > 140 ? '…' : ''}</div></li>`;
}
function peopleView() {
  const p = ui.people;
  const leads = D('leads').filter((l) => !p.venture || l.venture === p.venture);
  const cols = M.LEAD_STAGES.map((s) => {
    const items = leads.filter((l) => (l.stage || 'new') === s);
    return `<div class="mms-col"><h3 class="mms-col-h">${esc(STAGE_NAMES[s])} <span class="mms-muted">${items.length}</span></h3>${items.map((l) => {
      const org = byId('orgs', l.orgId);
      return `<a class="mms-lead" href="#lead-${esc(l.id)}"><span class="mms-b">${esc(l.title)}</span><span class="mms-small mms-muted">${esc(areaName(l.venture))}${org ? ' · ' + esc(org.name) : ''}</span>${l.valueEur ? `<span class="mms-small">€${esc(Number(l.valueEur).toLocaleString('en-GB'))}</span>` : ''}${l.nextStepDate ? `<span class="mms-small ${l.nextStepDate < todayIso() ? 'mms-warn' : 'mms-muted'}">Next ${esc(fmtDate(l.nextStepDate))}</span>` : ''}</a>`;
    }).join('')}</div>`;
  }).join('');
  const q = M.normalizeName(p.q);
  const contacts = D('contacts').filter((c) => !q || M.normalizeName([c.name, c.orgName, c.role, (c.emails || []).join(' '), (c.phones || []).join(' ')].join(' ')).includes(q)).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const orgs = D('orgs').filter((o) => !q || M.normalizeName([o.name, o.domain, o.country].join(' ')).includes(q)).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  return `<div class="mms-hero mms-hero-row"><h1 class="mms-h1">People</h1><div class="mms-actions"><a class="mms-btn" href="#new-contact">+ Contact</a><a class="mms-btn" href="#new-org">+ Organization</a><a class="mms-btn" href="#new-lead">+ Lead</a></div></div>
    <section class="mms-mb"><div class="mms-hero-row"><h2 class="mms-h2">Leads</h2><select data-change="people-venture" aria-label="Venture"><option value="">All ventures</option>${M.AREAS.map((a) => `<option value="${a.slug}"${p.venture === a.slug ? ' selected' : ''}>${esc(a.short)}</option>`).join('')}</select></div><div class="mms-board">${cols}</div></section>
    <div class="mms-filters"><input type="search" id="people-q" data-bind="people-q" value="${esc(p.q)}" placeholder="Search people and organizations" aria-label="Search people and organizations"><span class="mms-small mms-muted">${contacts.length} contacts, ${orgs.length} organizations</span></div>
    <section class="mms-mb"><h2 class="mms-h2">Contacts</h2>${contacts.length ? `<div class="mms-table-wrap"><table class="mms-table"><thead><tr><th>Name</th><th>Organization</th><th>Role</th><th>Areas</th><th>Last contact</th></tr></thead><tbody>${contacts.map((c) => `<tr><td><a href="#contact-${esc(c.id)}">${esc(c.name)}</a>${(c.possibleDuplicateOf || []).length ? ' <span class="mms-flag">Possible duplicate</span>' : ''}</td><td>${c.orgId ? `<a href="#org-${esc(c.orgId)}">${esc(c.orgName || '')}</a>` : ''}</td><td>${esc(c.role || '')}</td><td>${esc(areasOf(c).map(areaName).join(', '))}</td><td>${esc(fmtDate(c.lastContactedAt))}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mms-muted">No contacts yet.</p>'}</section>
    <section><h2 class="mms-h2">Organizations</h2>${orgs.length ? `<div class="mms-table-wrap"><table class="mms-table"><thead><tr><th>Name</th><th>Type</th><th>Country</th><th>Contacts</th><th>Leads</th></tr></thead><tbody>${orgs.map((o) => `<tr><td><a href="#org-${esc(o.id)}">${esc(o.name)}</a></td><td>${esc(o.type || '')}</td><td>${esc(o.country || '')}</td><td class="mms-num">${D('contacts').filter((c) => c.orgId === o.id).length}</td><td class="mms-num">${D('leads').filter((l) => l.orgId === o.id).length}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mms-muted">No organizations yet.</p>'}</section>`;
}

// ---------- record forms ----------
const FIELDS = {
  contact: [['name', 'Name', 'text', true], ['emails', 'Emails (one per line)', 'list'], ['phones', 'Phones (one per line; no country code means +352)', 'list'], ['role', 'Role', 'text'], ['orgId', 'Organization', 'org'], ['newOrg', 'Or a new organization', 'text'], ['areaIds', 'Areas', 'areas'], ['howWeMet', 'How we met', 'textarea']],
  org: [['name', 'Name', 'text', true], ['type', 'Type', 'select', false, M.ORG_TYPES], ['website', 'Website', 'text'], ['country', 'Country', 'text'], ['areaIds', 'Areas', 'areas']],
  lead: [['title', 'Title', 'text', true], ['venture', 'Venture', 'area', true], ['stage', 'Stage', 'select', false, M.LEAD_STAGES], ['orgId', 'Organization', 'org'], ['contactId', 'Main contact', 'contact'], ['valueEur', 'Value (EUR)', 'number'], ['nextStepDate', 'Next step date', 'date'], ['milestoneId', 'Milestone it serves', 'milestone'], ['lostReason', 'Lost reason', 'text']],
  conversation: [['date', 'Date', 'date', true], ['type', 'Type', 'select', false, M.CONVERSATION_TYPES], ['summary', 'Summary', 'textarea', true], ['areaIds', 'Areas', 'areas'], ['emailThreadUrl', 'Email thread link', 'text']],
  goal: [['title', 'Title', 'text', true], ['intro', 'Intro', 'textarea'], ['minimum', 'Minimum', 'textarea'], ['stretch', 'Stretch', 'textarea']],
  milestone: [['title', 'Title', 'text', true], ['when', 'When (as in the plan, e.g. Q1–Q2)', 'text'], ['tag', 'Type', 'select', false, ['', ...M.TAGS]], ['areaId', 'Area', 'area']],
  next_step: [['title', 'Title', 'text', true], ['dueDate', 'Due', 'date'], ['whoseMove', 'Whose move', 'select', false, ['mine', 'theirs']]],
};
function fieldHtml(type, r, [key, label, kind, required, options]) {
  const id = `fld-${type}-${key}`;
  const v = r[key];
  const req = required ? ' required' : '';
  const opt = (val, lab, cur) => `<option value="${esc(val)}"${String(cur ?? '') === String(val) ? ' selected' : ''}>${esc(lab)}</option>`;
  let input;
  if (kind === 'textarea') input = `<textarea id="${id}" name="${key}" rows="4"${req}>${esc(v || '')}</textarea>`;
  else if (kind === 'list') input = `<textarea id="${id}" name="${key}" rows="2">${esc((v || []).join('\n'))}</textarea>`;
  else if (kind === 'select') input = `<select id="${id}" name="${key}">${options.map((o) => opt(o, o || '—', v)).join('')}</select>`;
  else if (kind === 'area') input = `<select id="${id}" name="${key}"${req}>${opt('', '—', v)}${M.AREAS.map((a) => opt(a.slug, a.short, v)).join('')}</select>`;
  else if (kind === 'areas') input = `<div class="mms-checks" id="${id}">${M.AREAS.map((a) => `<label><input type="checkbox" name="${key}" value="${a.slug}"${(v || []).includes(a.slug) ? ' checked' : ''}> ${esc(a.short)}</label>`).join('')}</div>`;
  else if (kind === 'org') input = `<select id="${id}" name="${key}">${opt('', '—', v)}${D('orgs').sort((a, b) => String(a.name).localeCompare(String(b.name))).map((o) => opt(o.id, o.name, v)).join('')}</select>`;
  else if (kind === 'contact') input = `<select id="${id}" name="${key}">${opt('', '—', v)}${D('contacts').sort((a, b) => String(a.name).localeCompare(String(b.name))).map((o) => opt(o.id, o.name, v)).join('')}</select>`;
  else if (kind === 'milestone') input = `<select id="${id}" name="${key}">${opt('', '—', v)}${milestonesSorted().map((m) => opt(m.id, `${m.code} ${m.title.slice(0, 60)}`, v)).join('')}</select>`;
  else input = `<input id="${id}" name="${key}" type="${kind === 'number' ? 'number' : kind === 'date' ? 'date' : 'text'}"${kind === 'number' ? ' step="any"' : ''} value="${esc(v ?? '')}"${req}>`;
  return `<div class="mms-field${kind === 'textarea' || kind === 'areas' ? ' mms-field-wide' : ''}"><label for="${id}">${esc(label)}</label>${input}</div>`;
}
function recordForm(type, r, isNew) {
  const fields = FIELDS[type];
  if (!fields) return '';
  return `<form class="mms-card mms-form" data-form="record" data-type="${esc(type)}" data-id="${esc(r.id || '')}">
    <div class="mms-fields">${fields.filter((f) => !(f[0] === 'newOrg' && !isNew && r.orgId)).map((f) => fieldHtml(type, r, f)).join('')}</div>
    <div class="mms-actions"><button class="mms-btn mms-btn-primary">${isNew ? 'Create' : 'Save'}</button>${isNew ? '' : r.archived ? `<button type="button" class="mms-btn" data-act="restore" data-type="${esc(type)}" data-id="${esc(r.id)}">Restore</button>` : `<button type="button" class="mms-btn mms-btn-quiet" data-act="archive" data-type="${esc(type)}" data-id="${esc(r.id)}">Archive</button>`}</div></form>`;
}
function readForm(form, type) {
  const fd = new FormData(form);
  const out = {};
  for (const [key, , kind] of FIELDS[type]) {
    if (kind === 'areas') out[key] = fd.getAll(key);
    else if (kind === 'list') out[key] = String(fd.get(key) || '').split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
    else if (kind === 'number') { const s = String(fd.get(key) ?? '').trim(); out[key] = s === '' ? (key === 'qEnd' ? null : 0) : Number(s); }
    else out[key] = String(fd.get(key) ?? '').trim();
  }
  if (type === 'contact') {
    out.emails = out.emails.map(M.normalizeEmail).filter(Boolean);
    out.phones = out.phones.map((p) => M.normalizePhone(p)).filter(Boolean);
  }
  return out;
}
async function saveRecord(form) {
  const type = form.dataset.type;
  const id = form.dataset.id;
  const coll = M.TYPE_TO_COLLECTION[type];
  const v = readForm(form, type);
  if (type === 'contact') {
    if (v.newOrg) {
      const m = M.matchOrg(D('orgs'), { name: v.newOrg });
      v.orgId = m.kind === 'matched' ? m.org.id : await store.create('orgs', { name: v.newOrg, type: 'company', website: '', domain: '', country: '', areaIds: v.areaIds });
    }
    delete v.newOrg;
    const org = byId('orgs', v.orgId);
    v.orgName = org ? org.name : '';
    if (!id) {
      const match = M.matchContact(D('contacts'), { name: v.name, email: v.emails[0], phone: v.phones[0] });
      if (match.kind === 'matched') { flashThen(`${match.contact.name} already exists (same ${match.by}). Opened their page.`); location.hash = `contact-${match.contact.id}`; return; }
      v.possibleDuplicateOf = match.kind === 'possible_duplicate' ? match.candidates.map((c) => c.id) : [];
      v.lastContactedAt = '';
    }
  }
  if (type === 'org') v.domain = M.domainOf(v.website);
  if (type === 'lead') { const c = byId('contacts', v.contactId); v.contactName = c ? c.name : ''; }
  if (type === 'milestone') { if (!v.qEnd) v.qEnd = M.whenToQuarter(v.when); }
  if (type === 'next_step' && v.whoseMove !== 'theirs') v.whoseMove = 'mine';
  if (id) { await store.update(coll, id, v); flashThen('Saved.'); render(); }
  else {
    if (type === 'lead') v.stage = v.stage || 'new';
    const newId = await store.create(coll, v);
    flashThen('Created.');
    location.hash = `${type.replace('_', '-')}-${newId}`;
  }
}

function newRecordView(type) {
  if (!['contact', 'org', 'lead'].includes(type)) return notFound();
  const label = { contact: 'New contact', org: 'New organization', lead: 'New lead' }[type];
  const init = type === 'org' ? { type: 'company' } : type === 'lead' ? { stage: 'new' } : {};
  return `<p class="mms-small"><a href="#people">← People</a></p><h1 class="mms-h1">${label}</h1>${recordForm(type, init, true)}`;
}

function recordView(type, id) {
  const coll = M.TYPE_TO_COLLECTION[type];
  const r = coll ? byId(coll, id) : null;
  if (!r) return `<h1 class="mms-h1">Not found</h1><p class="mms-muted">This ${esc(type.replace('_', ' '))} does not exist, or it is still loading.</p><p><a href="#home">Home</a></p>`;
  const archived = r.archived ? '<div class="mms-alert">This record is archived. Restore it to use it again.</div>' : '';
  const src = `<p class="mms-small mms-muted">Added ${esc(fmtDate(r.createdAt))}${r._source ? ` · last change by ${esc(sourceLabel(r._source))} ${esc(fmtTime(r.updatedAt))}` : ''}</p>`;
  if (type === 'milestone') {
    const g = goalOf(r);
    const steps = r.steps || [];
    const p = M.milestoneProgress(r);
    const hist = D('status_updates').filter((h) => h.milestoneId === r.id).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const counted = D('conversations').filter((c) => c.countsFor && c.countsFor === r.code).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const follow = D('next_steps').filter((s) => s.parent && s.parent.type === 'milestone' && s.parent.id === r.id);
    const leads = D('leads').filter((l) => l.milestoneId === r.id);
    const flag = r.status === 'done' || r.status === 'dropped' ? '' : overdue(r) ? '<span class="mms-flag">Overdue</span>' : attention(r) ? '<span class="mms-flag">Needs attention</span>' : '';
    return `<p class="mms-small"><a href="#area-${esc(r.areaId)}">← ${esc(areaName(r.areaId))}</a>${g ? ` · <a href="#goal-${esc(g.id)}">${esc(g.code)} ${esc(g.title)}</a>` : ''}</p>${archived}
      <div class="mms-mhead ${statusClass(r.status)}">${ring(p, 84)}
        <div><div class="mms-ms-top"><span class="mms-code">${esc(r.code)}</span><span class="mms-muted">Due ${esc(r.when || 'Q' + M.quarterEnd(r))}</span>${r.tag ? `<span class="mms-pill">${esc(r.tag)}</span>` : ''}${flag}</div>
        <h1 class="mms-h1 mms-mtitle">${esc(r.title)}</h1><div class="mms-ms-acts">${statusSelect(r)}<span class="mms-small mms-muted">${esc(progressLabel(r))}</span></div></div></div>
      <div class="mms-mgrid">
        <div>
          <section class="mms-card mms-mb"><h2 class="mms-h2">Steps</h2><p class="mms-small mms-muted">Tick a step when it's done; progress follows the steps${r.counter ? ' and the count' : ''}.</p>${stepDots(steps)}${stepList(r, true)}</section>
          ${r.counter ? `<section class="mms-card mms-mb"><h2 class="mms-h2">Count</h2><p class="mms-small mms-muted">The tick is where a steady pace puts you today. Logging a conversation that counts toward ${esc(r.code)} adds 1.</p>${counterBlock(r)}${counted.length ? `<ul class="mms-list mms-mt">${counted.slice(0, 8).map(convLine).join('')}</ul>` : ''}</section>` : ''}
          <section class="mms-card mms-mb"><h2 class="mms-h2">Notes</h2><textarea id="notes-${esc(r.id)}" rows="5" aria-label="Notes">${esc(r.notes || '')}</textarea><button type="button" class="mms-btn" data-act="notes-save" data-id="${esc(r.id)}">Save notes</button></section>
        </div>
        <aside>
          ${follow.length ? `<section class="mms-card mms-mb"><h2 class="mms-h2">Follow-ups</h2>${stepsBlock(follow, 'milestone', r.id)}</section>` : ''}
          ${leads.length ? `<section class="mms-card mms-mb"><h2 class="mms-h2">Leads</h2><ul class="mms-list">${leads.map(leadLine).join('')}</ul></section>` : ''}
          <section class="mms-card mms-mb"><h2 class="mms-h2">Links</h2>${linksBlock(D('links').filter((l) => l.parent && l.parent.type === 'milestone' && l.parent.id === r.id), 'milestone', r.id)}</section>
          <section class="mms-card mms-mb"><h2 class="mms-h2">History</h2>${hist.length ? `<ul class="mms-hist">${hist.slice(0, 20).map((h) => `<li><span class="mms-muted">${esc(fmtDate(h.date))}</span> ${esc(h.field)}: ${esc(h.from)} → <b>${esc(h.to)}</b> <span class="mms-muted">· ${esc(sourceLabel(h.source))}</span></li>`).join('')}</ul>` : '<p class="mms-small mms-muted">No changes yet.</p>'}</section>
          <details class="mms-card mms-mb"><summary class="mms-b">Edit title, timing and type</summary>${recordForm('milestone', r)}</details>
          ${src}
        </aside>
      </div>`;
  }
  if (type === 'goal') {
    const ms = milestonesSorted().filter((m) => m.goalId === r.id);
    return `<p class="mms-small"><a href="#milestones">← All goals</a></p>${archived}${goalHeader(r, ms)}<div class="mms-ms-list">${ms.map(milestoneCard).join('')}</div>
      <details class="mms-card mms-mt"><summary class="mms-b">Edit goal text</summary>${recordForm('goal', r)}</details><h2 class="mms-h2 mms-mt">Links</h2>${linksBlock(D('links').filter((l) => l.parent && l.parent.type === 'goal' && l.parent.id === r.id), 'goal', r.id)}`;
  }
  if (type === 'next_step') {
    return `<p class="mms-small">${r.parent ? `<a href="${hrefOf(r.parent.type, r.parent.id)}">← ${esc(parentLabel(r.parent))}</a>` : '<a href="#home">← Home</a>'}</p>${archived}<h1 class="mms-h1">${esc(r.title)}</h1><ul class="mms-list">${nextStepRow(r)}</ul>${src}${recordForm('next_step', r)}`;
  }
  if (type === 'link') return `<h1 class="mms-h1">${esc(r.title || r.url)}</h1><p><a href="${esc(/^https?:\/\//i.test(r.url) ? r.url : '#')}" target="_blank" rel="noopener noreferrer">${esc(r.url)}</a></p>${r.parent ? `<p><a href="${hrefOf(r.parent.type, r.parent.id)}">${esc(parentLabel(r.parent))}</a></p>` : ''}${src}`;
  if (type === 'metric') return `<p class="mms-small"><a href="#area-health">← Health</a></p><h1 class="mms-h1">${esc(r.metric)}: ${esc(r.value)} ${esc(r.unit || '')}</h1><p>${esc(r.period)}${r.note ? ' · ' + esc(r.note) : ''}</p>${src}`;

  const back = '<p class="mms-small"><a href="#people">← People</a></p>';
  const rel = (title, body) => `<section class="mms-card mms-mb"><h2 class="mms-h2">${title}</h2>${body}</section>`;
  const linksFor = (t) => D('links').filter((l) => l.parent && l.parent.type === t && l.parent.id === r.id);
  if (type === 'contact') {
    const dups = (r.possibleDuplicateOf || []).map((x) => byId('contacts', x)).filter(Boolean);
    const convs = D('conversations').filter((c) => (c.contactIds || []).includes(r.id)).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const steps = D('next_steps').filter((s) => (s.contactIds || []).includes(r.id) || (s.parent && s.parent.type === 'contact' && s.parent.id === r.id));
    const leads = D('leads').filter((l) => l.contactId === r.id);
    return `${back}${archived}<div class="mms-hero"><h1 class="mms-h1">${esc(r.name)}</h1><p class="mms-muted">${esc([r.role, r.orgName].filter(Boolean).join(', '))}${r.lastContactedAt ? ` · last contact ${esc(fmtDate(r.lastContactedAt))}` : ''}</p>
      <p class="mms-small">${[...(r.emails || []).map((e) => `<a href="mailto:${esc(e)}">${esc(e)}</a>`), ...(r.phones || []).map((p) => `<a href="tel:${esc(p)}">${esc(p)}</a>`)].join(' · ')}</p>
      <a class="mms-btn mms-btn-primary" href="#log" data-act="log-with" data-id="${esc(r.id)}">+ Log conversation with ${esc(r.name.split(' ')[0])}</a></div>
      ${dups.length ? `<div class="mms-alert">Possible duplicate of ${dups.map((d) => `<a href="#contact-${esc(d.id)}">${esc(d.name)}</a>${d.orgName ? ' (' + esc(d.orgName) + ')' : ''}`).join(', ')}. <button type="button" class="mms-link-btn" data-act="not-dup" data-id="${esc(r.id)}">Not the same person</button> · <button type="button" class="mms-link-btn" data-act="archive" data-type="contact" data-id="${esc(r.id)}">Archive this one</button></div>` : ''}
      <div class="mms-cols"><div>${rel('Conversations', convs.length ? `<ul class="mms-list">${convs.map(convLine).join('')}</ul>` : '<p class="mms-muted">None yet.</p>')}${rel('Next steps', stepsBlock(steps, 'contact', r.id))}${leads.length ? rel('Leads', `<ul class="mms-list">${leads.map(leadLine).join('')}</ul>`) : ''}${rel('Links', linksBlock(linksFor('contact'), 'contact', r.id))}</div>
      <div><h2 class="mms-h2">Details</h2>${recordForm('contact', r)}${src}</div></div>`;
  }
  if (type === 'org') {
    const contacts = D('contacts').filter((c) => c.orgId === r.id);
    const leads = D('leads').filter((l) => l.orgId === r.id);
    const convs = D('conversations').filter((c) => c.orgId === r.id).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return `${back}${archived}<div class="mms-hero"><h1 class="mms-h1">${esc(r.name)}</h1><p class="mms-muted">${esc([r.type, r.country, r.domain].filter(Boolean).join(' · '))}</p></div>
      <div class="mms-cols"><div>${rel('People', contacts.length ? `<ul class="mms-list">${contacts.map((c) => `<li><a href="#contact-${esc(c.id)}">${esc(c.name)}</a> <span class="mms-small mms-muted">${esc(c.role || '')}</span></li>`).join('')}</ul>` : '<p class="mms-muted">None yet.</p>')}${rel('Leads', leads.length ? `<ul class="mms-list">${leads.map(leadLine).join('')}</ul>` : '<p class="mms-muted">None.</p>')}${rel('Conversations', convs.length ? `<ul class="mms-list">${convs.map(convLine).join('')}</ul>` : '<p class="mms-muted">None yet.</p>')}${rel('Next steps', stepsBlock(D('next_steps').filter((s) => s.parent && s.parent.type === 'org' && s.parent.id === r.id), 'org', r.id))}${rel('Links', linksBlock(linksFor('org'), 'org', r.id))}</div>
      <div><h2 class="mms-h2">Details</h2>${recordForm('org', r)}${src}</div></div>`;
  }
  if (type === 'lead') {
    const convs = D('conversations').filter((c) => c.leadId === r.id).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const ms = byId('milestones', r.milestoneId);
    return `${back}${archived}<div class="mms-hero"><h1 class="mms-h1">${esc(r.title)}</h1><p class="mms-muted">${esc(areaName(r.venture))} · ${esc(STAGE_NAMES[r.stage] || r.stage)}${ms ? ` · serves <a href="#milestone-${esc(ms.id)}">${esc(ms.code)}</a>` : ''}</p>
      <div class="mms-stages">${M.LEAD_STAGES.map((s) => `<button type="button" class="mms-chip${r.stage === s ? ' is-on' : ''}" data-act="lead-stage" data-id="${esc(r.id)}" data-v="${s}" aria-pressed="${r.stage === s}">${esc(STAGE_NAMES[s])}</button>`).join('')}</div></div>
      <div class="mms-cols"><div>${rel('Conversations', convs.length ? `<ul class="mms-list">${convs.map(convLine).join('')}</ul>` : '<p class="mms-muted">None yet. Pick this lead when you log a conversation.</p>')}${rel('Next steps', stepsBlock(D('next_steps').filter((s) => s.parent && s.parent.type === 'lead' && s.parent.id === r.id), 'lead', r.id))}${rel('Links', linksBlock(linksFor('lead'), 'lead', r.id))}</div>
      <div><h2 class="mms-h2">Details</h2>${recordForm('lead', r)}${src}</div></div>`;
  }
  if (type === 'conversation') {
    const people = (r.contactIds || []).map((x) => byId('contacts', x)).filter(Boolean);
    const lead = byId('leads', r.leadId);
    return `${back}${archived}<div class="mms-hero"><h1 class="mms-h1">${esc(fmtDate(r.date))} · ${esc(r.type)}</h1><p>${people.map((c) => `<a href="#contact-${esc(c.id)}">${esc(c.name)}</a>`).join(', ')}${lead ? ` · lead <a href="#lead-${esc(lead.id)}">${esc(lead.title)}</a>` : ''}${r.countsFor ? ` · counts for <b>${esc(r.countsFor)}</b>` : ''}</p></div>
      <div class="mms-cols"><div>${rel('Summary', `<p class="mms-pre">${esc(r.summary)}</p>${r.emailThreadUrl && /^https?:\/\//i.test(r.emailThreadUrl) ? `<p><a href="${esc(r.emailThreadUrl)}" target="_blank" rel="noopener noreferrer">Email thread</a></p>` : ''}`)}${rel('Next steps', stepsBlock(D('next_steps').filter((s) => s.conversationId === r.id || (s.parent && s.parent.type === 'conversation' && s.parent.id === r.id)), 'conversation', r.id))}${rel('Links', linksBlock(linksFor('conversation'), 'conversation', r.id))}</div>
      <div><h2 class="mms-h2">Edit</h2>${recordForm('conversation', r)}${src}</div></div>`;
  }
  return notFound();
}

// ---------- Log conversation ----------
function logView() {
  const L = ui.log;
  const picked = L.picked.map((id) => byId('contacts', id)).filter(Boolean);
  const counters = milestonesSorted().filter((m) => m.counter && m.status !== 'done' && m.status !== 'dropped');
  const leads = D('leads').filter((l) => !['won', 'lost'].includes(l.stage));
  const row = (i) => `<div class="mms-ns-row"><input id="log-ns-${i}" placeholder="Next step ${i + 1}" aria-label="Next step ${i + 1}"><input id="log-nsd-${i}" type="date" aria-label="Due date ${i + 1}"><select id="log-nsw-${i}" aria-label="Whose move ${i + 1}"><option value="mine">My move</option><option value="theirs">Their move</option></select></div>`;
  return `<div class="mms-hero"><h1 class="mms-h1">Log a conversation</h1><p class="mms-muted">Type a name. Pick the person if they are already here; otherwise their details below create a new contact.</p></div>
  <form class="mms-card mms-form" data-form="log">
    <div class="mms-field mms-field-wide"><label for="log-name">Who</label>
      <div class="mms-picked">${picked.map((c) => `<span class="mms-chip is-on">${esc(c.name)} <button type="button" class="mms-x" data-act="log-unpick" data-id="${esc(c.id)}" aria-label="Remove ${esc(c.name)}">×</button></span>`).join('')}</div>
      <input id="log-name" autocomplete="off" placeholder="${picked.length ? 'Add another person (optional)' : 'Name, e.g. Alex Martin'}"><div id="log-matches" class="mms-matches" aria-live="polite"></div></div>
    <fieldset class="mms-fieldset"><legend>New person (only if they are not in MMS yet)</legend><div class="mms-fields">
      <div class="mms-field"><label for="log-email">Email</label><input id="log-email" type="email"></div>
      <div class="mms-field"><label for="log-phone">Phone</label><input id="log-phone" type="tel" placeholder="621 123 456 means +352"></div>
      <div class="mms-field"><label for="log-role">Role</label><input id="log-role"></div>
      <div class="mms-field"><label for="log-org">Organization</label><input id="log-org" list="log-orgs"><datalist id="log-orgs">${D('orgs').map((o) => `<option value="${esc(o.name)}">`).join('')}</datalist></div>
      <label class="mms-check"><input type="checkbox" id="log-force" data-bind="log-force"${L.forceNew ? ' checked' : ''}> A contact with this name exists, but this is a different person</label></div></fieldset>
    <div class="mms-fields">
      <div class="mms-field"><label for="log-type">Type</label><select id="log-type">${M.CONVERSATION_TYPES.map((t) => `<option>${t}</option>`).join('')}</select></div>
      <div class="mms-field"><label for="log-date">Date</label><input id="log-date" type="date" value="${todayIso()}"></div>
      <div class="mms-field"><label for="log-area">Area</label><select id="log-area"><option value="">—</option>${M.AREAS.map((a) => `<option value="${a.slug}">${esc(a.short)}</option>`).join('')}</select></div>
      <div class="mms-field"><label for="log-counts">Counts toward</label><select id="log-counts"><option value="">Nothing</option>${counters.map((m) => `<option value="${esc(m.code)}">${esc(m.code)} ${esc(m.title.slice(0, 50))} (${esc(m.counter.current || 0)} of ${esc(m.counter.target)})</option>`).join('')}</select></div>
      <div class="mms-field"><label for="log-lead">Lead</label><select id="log-lead"><option value="">None</option>${leads.map((l) => `<option value="${esc(l.id)}">${esc(l.title)}</option>`).join('')}</select></div>
      <div class="mms-field mms-field-wide"><label for="log-summary">What you discussed</label><textarea id="log-summary" rows="5" required></textarea></div>
      <div class="mms-field mms-field-wide"><label>Next steps</label>${row(0)}${row(1)}${row(2)}</div></div>
    ${L.error ? `<div class="mms-alert" role="alert">${esc(L.error)}</div>` : ''}
    <div class="mms-actions"><button class="mms-btn mms-btn-primary">Save conversation</button><a class="mms-btn mms-btn-quiet" href="#home">Cancel</a></div></form>`;
}
function renderMatches() {
  const box = document.getElementById('log-matches');
  const input = document.getElementById('log-name');
  if (!box || !input) return;
  const q = M.normalizeName(input.value);
  if (q.length < 2) { box.innerHTML = ''; return; }
  const found = D('contacts').filter((c) => !ui.log.picked.includes(c.id) && M.normalizeName([c.name, (c.emails || []).join(' '), c.orgName].join(' ')).includes(q)).slice(0, 6);
  box.innerHTML = found.length
    ? found.map((c) => `<button type="button" class="mms-match" data-act="log-pick" data-id="${esc(c.id)}"><b>${esc(c.name)}</b> <span class="mms-small mms-muted">${esc([c.role, c.orgName, (c.emails || [])[0], (c.phones || [])[0]].filter(Boolean).join(' · '))}</span></button>`).join('') + '<p class="mms-small mms-muted">Not one of these? Fill in the new person below.</p>'
    : '<p class="mms-small mms-muted">No contact with this name yet. Saving creates one.</p>';
}
const val = (id) => { const el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; };
async function saveLog() {
  const L = ui.log;
  L.error = '';
  const ids = L.picked.slice();
  const name = val('log-name');
  const email = val('log-email'); const phone = val('log-phone'); const orgName = val('log-org'); const role = val('log-role');
  const area = val('log-area');
  if (name) {
    const m = M.matchContact(D('contacts'), { name, email, phone });
    if (m.kind === 'matched') { if (!ids.includes(m.contact.id)) ids.push(m.contact.id); }
    else if (m.kind === 'possible_duplicate' && !L.forceNew) {
      L.error = `${m.candidates.map((c) => c.name + (c.orgName ? ` (${c.orgName})` : '')).join(', ')} already exists. Pick them in the list above, or tick "different person".`;
      render(); renderMatches(); return;
    } else {
      let orgId = ''; let org = null;
      if (orgName || (email && !M.PUBLIC_EMAIL_DOMAINS.includes(M.domainOf(email)))) {
        const om = M.matchOrg(D('orgs'), { name: orgName, website: M.domainOf(email) });
        if (om.kind === 'matched') org = om.org;
        else if (orgName) { const domain = M.domainOf(email); orgId = await store.create('orgs', { name: orgName, type: 'company', website: domain && !M.PUBLIC_EMAIL_DOMAINS.includes(domain) ? domain : '', domain: domain && !M.PUBLIC_EMAIL_DOMAINS.includes(domain) ? domain : '', country: '', areaIds: area ? [area] : [] }); org = { id: orgId, name: orgName }; }
      }
      const cid = await store.create('contacts', {
        name, emails: email ? [M.normalizeEmail(email)] : [], phones: phone ? [M.normalizePhone(phone)] : [], role,
        orgId: org ? org.id : '', orgName: org ? org.name : '', howWeMet: '', areaIds: area ? [area] : [], lastContactedAt: '',
        possibleDuplicateOf: m.kind === 'possible_duplicate' ? m.candidates.map((c) => c.id) : [],
      });
      ids.push(cid);
    }
  }
  if (!ids.length) { L.error = 'Say who the conversation was with.'; render(); return; }
  const summary = val('log-summary');
  if (!summary) { L.error = 'Add a short summary.'; render(); return; }
  const contacts = ids.map((id) => byId('contacts', id)).filter(Boolean);
  const areaIds = [...new Set([...(area ? [area] : []), ...contacts.flatMap(areasOf)])];
  const convId = await store.create('conversations', {
    date: val('log-date') || todayIso(), type: val('log-type') || 'meeting', summary, contactIds: ids,
    contactNames: ids.map((id) => (byId('contacts', id) || {}).name || name), orgId: (contacts[0] || {}).orgId || '',
    leadId: val('log-lead'), areaIds, countsFor: val('log-counts'), emailThreadUrl: '',
  });
  for (let i = 0; i < 3; i++) {
    const t = val(`log-ns-${i}`);
    if (!t) continue;
    await store.create('next_steps', { title: t, dueDate: val(`log-nsd-${i}`), done: false, doneAt: '', whoseMove: val(`log-nsw-${i}`) === 'theirs' ? 'theirs' : 'mine', parent: { type: 'contact', id: ids[0] }, contactIds: ids, conversationId: convId, areaIds });
  }
  ui.log = { picked: [], error: '', forceNew: false };
  flashThen('Conversation saved.');
  location.hash = `contact-${ids[0]}`;
}

// ---------- Activity ----------
function activityView() {
  const s = ui.activity.source;
  const items = store.data.activity.filter((a) => !s || sourceGroup(a.source) === s);
  const opt = (v, l) => `<option value="${v}"${s === v ? ' selected' : ''}>${l}</option>`;
  return `<div class="mms-hero mms-hero-row"><h1 class="mms-h1">Activity</h1><select data-change="act-source" aria-label="Who made the change">${opt('', 'Everyone')}${opt('you', 'You')}${opt('claude', 'Claude')}${opt('agent', 'Agents')}${opt('system', 'System')}</select></div>
    <p class="mms-muted mms-small">Every change to MMS, newest first (last ${store.data.activity.length}). Undo puts a record back as it was before that change.</p>
    ${items.length ? `<ul class="mms-list mms-act-list">${items.map((a) => activityRow(a)).join('')}</ul>` : '<p class="mms-muted">No activity yet.</p>'}`;
}
async function undo(actId) {
  const a = store.data.activity.find((x) => x.id === actId);
  if (!a || !WRITABLE.includes(a.collection)) return;
  if (a.action === 'create') await store.update(a.collection, a.docId, { archived: true }, 'ui-undo');
  else if (a.before) await store.setRaw(a.collection, a.docId, { ...a.before, updatedAt: nowIso(), _source: 'ui-undo' });
  ui.undone.add(a.id);
  flashThen('Undone.');
  render();
}

// ---------- Settings ----------
function settingsView() {
  const st = byId('settings', 'main') || {};
  const A = ui.admin;
  const fn = CFG.fnMms;
  const mcp = fn ? fn.replace(/\/$/, '') + '/mcp' : '';
  const prev = ui.importPreview;
  return `<div class="mms-hero"><h1 class="mms-h1">Settings</h1><p class="mms-muted">Signed in as ${esc(user.email)}. <button type="button" class="mms-link-btn" data-act="signout">Sign out</button></p></div>
  <section class="mms-card mms-mb"><h2 class="mms-h2">Connect Claude</h2>
    ${mcp ? `<p>Connector URL: <code id="mcp-url">${esc(mcp)}</code> <button type="button" class="mms-btn" data-act="copy" data-text="${esc(mcp)}">Copy</button></p>
    <p class="mms-small">claude.ai: Settings → Connectors → Add custom connector, paste the URL, then sign in with Google when asked. Claude Code: <code>claude mcp add --transport http mms ${esc(mcp)}</code></p>` : '<p class="mms-warn">The MMS server URL is not set yet (fn_mms in _data/firebase.yml). See docs/mms/DEPLOY.md.</p>'}
    <h3 class="mms-h3">Claude sessions</h3>${A.sessions ? (A.sessions.length ? `<ul class="mms-list">${A.sessions.map((s) => `<li>${esc(s.client)} <span class="mms-small mms-muted">since ${esc(fmtDate(s.createdAt))}, expires ${esc(fmtDate(s.expiresAt))}</span></li>`).join('')}</ul><button type="button" class="mms-btn" data-act="sessions-revoke">Sign out all Claude sessions</button>` : '<p class="mms-muted">No Claude sessions.</p>') : `<button type="button" class="mms-btn" data-act="sessions-load"${fn ? '' : ' disabled'}>Show sessions</button>`}</section>
  <section class="mms-card mms-mb"><h2 class="mms-h2">Agent tokens</h2><p class="mms-small mms-muted">For agents that write to MMS without you, such as the email agent. Email scope can add people, conversations, next steps and links. Health scope can store daily Apple Health figures. All can do everything except delete.</p>
    ${A.token ? `<div class="mms-flash"><b>Copy this token now. It is shown only once.</b><br><code class="mms-token">${esc(A.token.token)}</code> <button type="button" class="mms-btn" data-act="copy" data-text="${esc(A.token.token)}">Copy</button></div>` : ''}
    ${A.agents ? (A.agents.length ? `<table class="mms-table"><thead><tr><th>Agent</th><th>Scopes</th><th>Created</th><th>Last used</th><th></th></tr></thead><tbody>${A.agents.map((g) => `<tr><td>${esc(g.name)}</td><td>${esc((g.scopes || []).join(', '))}</td><td>${esc(fmtDate(g.createdAt))}</td><td>${esc(fmtDate(g.lastUsedAt))}</td><td>${g.revoked ? 'revoked' : `<button type="button" class="mms-link-btn" data-act="agent-revoke" data-id="${esc(g.id)}">Revoke</button>`}</td></tr>`).join('')}</tbody></table>` : '<p class="mms-muted">No agents yet.</p>') : `<button type="button" class="mms-btn" data-act="agents-load"${fn ? '' : ' disabled'}>Show agents</button>`}
    <form class="mms-inline mms-mt" data-form="agent-new"><input name="name" id="agent-name" placeholder="Agent name, e.g. email-agent" aria-label="Agent name" required><select name="scope" aria-label="Scope"><option value="email">email</option><option value="health">health</option><option value="all">all</option></select><button class="mms-btn"${fn ? '' : ' disabled'}>Create token</button></form>
    ${A.error ? `<div class="mms-alert">${esc(A.error)}</div>` : ''}</section>
  <section class="mms-card mms-mb"><h2 class="mms-h2">Weekly progress export</h2><label class="mms-check"><input type="checkbox" data-change="export"${st.exportEnabled ? ' checked' : ''}> Every Sunday at 20:00, write personal-strategy/progress-2027.md in hjaffal-notes from MMS</label>
    <p class="mms-small mms-muted">Leave this off until MMS is your source of truth: the export replaces that file.${st.lastExportAt ? ` Last export ${esc(fmtTime(st.lastExportAt))}.` : ''}</p></section>
  <section class="mms-card"><h2 class="mms-h2">Import the 2027 plan</h2><p class="mms-small mms-muted">Choose plan-2027.md and progress-2027.md from hjaffal-notes/personal-strategy, or paste them. Nothing is saved until you press Import. Goals and milestones that already exist are skipped.</p>
    <div class="mms-fields"><div class="mms-field mms-field-wide"><label for="imp-plan-file">plan-2027.md</label><input type="file" id="imp-plan-file" accept=".md,text/markdown,text/plain" data-change="imp-file" data-k="plan"><textarea id="imp-plan" rows="4" data-bind="imp-plan" placeholder="…or paste plan-2027.md">${esc(ui.importText.plan)}</textarea></div>
      <div class="mms-field mms-field-wide"><label for="imp-progress-file">progress-2027.md</label><input type="file" id="imp-progress-file" accept=".md,text/markdown,text/plain" data-change="imp-file" data-k="progress"><textarea id="imp-progress" rows="4" data-bind="imp-progress" placeholder="…or paste progress-2027.md">${esc(ui.importText.progress)}</textarea></div>
      <div class="mms-field mms-field-wide"><label for="imp-health">Goal 6 milestones that go to the Health tab (the rest go to Family)</label><input id="imp-health" data-bind="imp-health" value="${esc(ui.importText.health)}"></div></div>
    <div class="mms-actions"><button type="button" class="mms-btn" data-act="imp-preview">Preview</button>${prev && prev.milestones.some((m) => !m.exists) ? `<button type="button" class="mms-btn mms-btn-primary" data-act="imp-run">Import ${prev.goals.filter((g) => !g.exists).length} goals and ${prev.milestones.filter((m) => !m.exists).length} milestones</button>` : ''}</div>
    ${prev ? importPreview(prev) : ''}</section>`;
}
function importPreview(p) {
  if (!p.goals.length) return '<div class="mms-alert">No goals found. The plan needs "## 1. Title" headings with a When | Milestone | Tag table.</div>';
  return `<p class="mms-small">${p.goals.length} goals, ${p.milestones.length} milestones.${p.unmatched.length ? ` Progress rows with no plan milestone: ${esc(p.unmatched.join(', '))}.` : ''}</p>
    <div class="mms-table-wrap"><table class="mms-table"><thead><tr><th>Code</th><th>Milestone</th><th>Area</th><th>Due</th><th>Status</th><th>Counter</th><th></th></tr></thead><tbody>${p.milestones.map((m) => `<tr><td>${esc(m.data.code)}</td><td>${esc(m.data.title)}</td><td>${esc(areaName(m.data.areaId))}</td><td>Q${esc(m.data.qEnd)}</td><td>${esc(m.data.status)}${m.progressFound ? '' : ' <span class="mms-muted">(no progress row)</span>'}</td><td>${m.data.counter ? `${esc(m.data.counter.current)} of ${esc(m.data.counter.target)}` : ''}</td><td>${m.exists ? '<span class="mms-muted">exists, skipped</span>' : 'new'}</td></tr>`).join('')}</tbody></table></div>`;
}
async function adminFetch(path, body) {
  const token = await auth.currentUser.getIdToken();
  const res = await fetch(CFG.fnMms.replace(/\/$/, '') + path, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + token, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `Request failed (${res.status})`);
  return json;
}

// ---------- events ----------
async function onAct(el) {
  const act = el.dataset.act;
  const id = el.dataset.id;
  const m = id ? byId('milestones', id) : null;
  switch (act) {
    case 'toggle': ui.open.has(id) ? ui.open.delete(id) : ui.open.add(id); return render();
    case 'f-status': filtersFor(el.dataset.key).status = el.dataset.v; return render();
    case 'f-clear': ui.filters[el.dataset.key] = null; return render();
    case 'h-range': ui.healthRange = Number(el.dataset.v) || 365; return render();
    case 'h-metric': { ui.healthMetric = el.dataset.v || ''; render(); if (el.classList.contains('mms-cmp')) { const c = document.getElementById('h-chart'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); } return undefined; }
    case 'filter-attention': filtersFor('all').status = 'attention'; return undefined;
    case 'ctr': {
      if (!m || !m.counter) return undefined;
      const next = Math.max(0, Number(m.counter.current || 0) + Number(el.dataset.d));
      return store.update('milestones', id, { counter: { ...m.counter, current: next } });
    }
    case 'step-del': {
      const steps = (m.steps || []).slice(); steps.splice(Number(el.dataset.i), 1);
      return store.update('milestones', id, { steps });
    }
    case 'notes-save': await store.update('milestones', id, { notes: val(`notes-${id}`) }); flashThen('Notes saved.'); return render();
    case 'archive': case 'archive-quiet': {
      await store.update(M.TYPE_TO_COLLECTION[el.dataset.type], id, { archived: true });
      if (act === 'archive') { flashThen('Archived. Undo it from Activity.'); history.back(); }
      return undefined;
    }
    case 'restore': await store.update(M.TYPE_TO_COLLECTION[el.dataset.type], id, { archived: false }); flashThen('Restored.'); return render();
    case 'not-dup': return store.update('contacts', id, { possibleDuplicateOf: [] });
    case 'lead-stage': return store.update('leads', id, { stage: el.dataset.v });
    case 'undo': return undo(id);
    case 'log-pick': if (!ui.log.picked.includes(id)) ui.log.picked.push(id); render(); { const n = document.getElementById('log-name'); if (n) { n.value = ''; n.focus(); } } return renderMatches();
    case 'log-unpick': ui.log.picked = ui.log.picked.filter((x) => x !== id); return render();
    case 'log-with': ui.log = { picked: [id], error: '', forceNew: false }; return undefined;
    case 'signout': return signOut(auth);
    case 'copy': try { await navigator.clipboard.writeText(el.dataset.text); flashThen('Copied.'); } catch (e) { flashThen('Copy failed. Select the text and copy it.'); } return render();
    case 'agents-load': try { ui.admin.agents = (await adminFetch('/admin/agents')).agents; ui.admin.error = ''; } catch (e) { ui.admin.error = e.message; } return render();
    case 'agent-revoke': try { await adminFetch('/admin/agents/revoke', { id }); ui.admin.agents = (await adminFetch('/admin/agents')).agents; } catch (e) { ui.admin.error = e.message; } return render();
    case 'sessions-load': try { ui.admin.sessions = (await adminFetch('/admin/sessions')).sessions; ui.admin.error = ''; } catch (e) { ui.admin.error = e.message; } return render();
    case 'sessions-revoke': try { const r = await adminFetch('/admin/sessions/revoke', {}); flashThen(`Signed out ${r.revoked} Claude token${r.revoked === 1 ? '' : 's'}.`); ui.admin.sessions = []; } catch (e) { ui.admin.error = e.message; } return render();
    case 'imp-preview':
      ui.importPreview = buildImport(ui.importText.plan, ui.importText.progress, { existing: { goals: store.data.goals, milestones: store.data.milestones }, healthCodes: ui.importText.health.split(/[\s,;]+/).filter(Boolean) });
      return render();
    case 'imp-run': {
      const p = ui.importPreview; if (!p) return undefined;
      el.disabled = true;
      let n = 0;
      for (const g of p.goals.filter((x) => !x.exists)) { await store.setRaw('goals', g.id, g.data); n++; }
      for (const x of p.milestones.filter((y) => !y.exists)) { await store.setRaw('milestones', x.id, x.data); n++; }
      ui.importPreview = null;
      flashThen(`Imported ${n} records.`);
      location.hash = 'home';
      return render();
    }
    default: return undefined;
  }
}
async function onChange(el) {
  const k = el.dataset.change;
  const id = el.dataset.id;
  if (k === 'ms-status') return store.update('milestones', id, { status: el.value });
  if (k === 'filter') { filtersFor(el.dataset.key)[el.dataset.f] = el.value; return render(); }
  if (k === 'step') {
    const m = byId('milestones', id);
    const steps = (m.steps || []).map((s, i) => (i === Number(el.dataset.i) ? { ...s, done: el.checked } : s));
    return store.update('milestones', id, { steps });
  }
  if (k === 'ns-done') return store.update('next_steps', id, { done: el.checked, doneAt: el.checked ? nowIso() : '' });
  if (k === 'people-venture') { ui.people.venture = el.value; return render(); }
  if (k === 'act-source') { ui.activity.source = el.value; return render(); }
  if (k === 'export') { const st = byId('settings', 'main') || {}; const { id: _drop, ...rest } = st; return store.set('settings', 'main', { ...rest, exportEnabled: el.checked }); }
  if (k === 'imp-file' && el.files && el.files[0]) { ui.importText[el.dataset.k] = await el.files[0].text(); ui.importPreview = null; return render(); }
  return undefined;
}
async function onSubmit(form) {
  const k = form.dataset.form;
  const fd = new FormData(form);
  const id = form.dataset.id;
  if (k === 'record') return saveRecord(form);
  if (k === 'log') return saveLog();
  if (k === 'step-add') {
    const m = byId('milestones', id); const text = String(fd.get('text') || '').trim(); if (!text) return undefined;
    form.reset();
    return store.update('milestones', id, { steps: [...(m.steps || []), { text, done: false }] });
  }
  if (k === 'ctr-add') { const t = Number(fd.get('target')); if (!(t > 0)) return undefined; return store.update('milestones', id, { counter: { current: 0, target: t } }); }
  if (k === 'link-new') {
    const url = String(fd.get('url') || '').trim();
    if (!/^https?:\/\//i.test(url)) { flashThen('A link must start with https://'); return render(); }
    const kind = /drive\.google|docs\.google/.test(url) ? 'drive' : /github\.com/.test(url) ? 'github' : 'web';
    form.reset();
    return store.create('links', { title: String(fd.get('title') || '').trim() || url, url, kind, parent: { type: form.dataset.ptype, id: form.dataset.pid } });
  }
  if (k === 'ns-new') {
    const ptype = form.dataset.ptype; const pid = form.dataset.pid;
    const parent = byId(M.TYPE_TO_COLLECTION[ptype], pid) || {};
    const title = String(fd.get('title') || '').trim(); if (!title) return undefined;
    form.reset();
    return store.create('next_steps', { title, dueDate: String(fd.get('dueDate') || ''), done: false, doneAt: '', whoseMove: fd.get('whoseMove') === 'theirs' ? 'theirs' : 'mine', parent: { type: ptype, id: pid }, contactIds: ptype === 'contact' ? [pid] : (parent.contactIds || []), areaIds: areasOf(parent) });
  }
  if (k === 'agent-new') {
    try { ui.admin.token = await adminFetch('/admin/agents', { name: fd.get('name'), scopes: [fd.get('scope')] }); ui.admin.agents = (await adminFetch('/admin/agents')).agents; ui.admin.error = ''; form.reset(); } catch (e) { ui.admin.error = e.message; }
    return render();
  }
  return undefined;
}
function fail(e) { console.error(e); flashThen('That did not save: ' + (e && e.message ? e.message : e)); render(); }

root.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || !root.contains(el)) return;
  if (el.tagName === 'BUTTON') e.preventDefault();
  Promise.resolve(onAct(el)).catch(fail);
});
root.addEventListener('change', (e) => { const el = e.target.closest('[data-change]'); if (el) Promise.resolve(onChange(el)).catch(fail); });
root.addEventListener('submit', (e) => { const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault(); Promise.resolve(onSubmit(f)).catch(fail); });
root.addEventListener('input', (e) => {
  const el = e.target;
  if (el.id === 'log-name') return renderMatches();
  const b = el.dataset && el.dataset.bind;
  if (!b) return undefined;
  if (b === 'q') { filtersFor(el.dataset.key).q = el.value; return render(); }
  if (b === 'people-q') { ui.people.q = el.value; return render(); }
  if (b === 'log-force') { ui.log.forceNew = el.checked; return undefined; }
  if (b === 'imp-plan') { ui.importText.plan = el.value; ui.importPreview = null; return undefined; }
  if (b === 'imp-health') { ui.importText.health = el.value; ui.importPreview = null; return undefined; }
  if (b === 'imp-progress') { ui.importText.progress = el.value; ui.importPreview = null; return undefined; }
  return undefined;
});
root.addEventListener('change', (e) => { if (e.target.id === 'log-force') ui.log.forceNew = e.target.checked; });

// ---------- auth ----------
function isOwner(u) { return Boolean(u && u.email && u.email.toLowerCase() === OWNER && u.emailVerified); }
function renderSignIn() {
  root.innerHTML = `<div class="mms-auth">${LOGO}<h1 class="mms-h1">MMS</h1><p class="mms-muted">Private. Sign in with the owner's Google account.</p><button type="button" class="mms-btn mms-btn-primary" id="mms-signin">Sign in with Google</button><p class="mms-small mms-warn" id="mms-auth-err"></p></div>`;
  document.getElementById('mms-signin').onclick = () => signInWithPopup(auth, new GoogleAuthProvider()).catch((e) => { document.getElementById('mms-auth-err').textContent = e.message; });
}
function renderNotOwner() {
  root.innerHTML = `<div class="mms-auth">${LOGO}<h1 class="mms-h1">Not this account</h1><p class="mms-muted">${esc(user.email)} cannot open MMS.</p><button type="button" class="mms-btn" id="mms-out">Sign out</button></div>`;
  document.getElementById('mms-out').onclick = () => signOut(auth);
}
onAuthStateChanged(auth, (u) => {
  user = u;
  if (store) { store.stop(); store = null; }
  ui.errors = {};
  if (u && isOwner(u)) {
    store = createStore(app, render, (c, err) => { ui.errors[c] = err.code || err.message; render(); });
  }
  ui.route = parseRoute();
  render();
});
