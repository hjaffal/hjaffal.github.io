// MMS UI helpers: escaping, dates, labels and the small HTML charts used on Home.
// Every value that comes from data goes through esc() before it reaches innerHTML.

import { AREAS, TYPE_TO_COLLECTION } from './model.js';

export function esc(v) {
  return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function fmtDate(v) {
  if (!v) return '';
  const d = new Date(v.length === 10 ? v + 'T12:00:00' : v);
  if (Number.isNaN(d.getTime())) return esc(v);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
export function fmtTime(v) {
  if (!v) return '';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
export function daysBetween(a, b) { return Math.round((new Date(b) - new Date(a)) / 864e5); }

export function areaName(slug) { const a = AREAS.find((x) => x.slug === slug); return a ? a.short : (slug || ''); }

export function sourceGroup(src) {
  const s = String(src || '');
  if (s.startsWith('agent:')) return 'agent';
  if (s.startsWith('claude')) return 'claude';
  if (s.startsWith('ui')) return 'you';
  return 'system';
}
export function sourceLabel(src) {
  const s = String(src || '');
  if (s === 'ui') return 'You';
  if (s === 'ui-undo') return 'You (undo)';
  if (s === 'ui-import') return 'Import';
  if (s === 'claude-chat') return 'Claude chat';
  if (s === 'claude-code') return 'Claude Code';
  if (s.startsWith('agent:')) return 'Agent ' + s.slice(6);
  if (s.startsWith('system')) return 'System';
  return s || 'Unknown';
}

// Record type from a collection name, and the hash route of a record.
const COLLECTION_TO_TYPE = Object.fromEntries(Object.entries(TYPE_TO_COLLECTION).map(([t, c]) => [c, t]));
export function typeOf(coll) { return COLLECTION_TO_TYPE[coll] || coll; }
export function hrefOf(type, id) { return '#' + String(type).replace('_', '-') + '-' + encodeURIComponent(id); }

export function statusClass(s) { return 'st-' + String(s || 'not started').replace(/\s+/g, '-'); }

export function bar(pct, cls = '') {
  const p = Math.max(0, Math.min(100, Math.round(pct)));
  return `<span class="mms-bar ${cls}" role="img" aria-label="${p}%"><span style="width:${p}%"></span></span>`;
}

// A line of small SVG points for a metric trend. values: [{label, value}] oldest first.
export function sparkline(values, w = 220, h = 48) {
  const v = values.map((x) => Number(x.value)).filter((n) => Number.isFinite(n));
  if (v.length < 2) return '';
  const min = Math.min(...v); const max = Math.max(...v); const span = max - min || 1;
  const step = w / (v.length - 1);
  const pts = v.map((n, i) => `${(i * step).toFixed(1)},${(h - 4 - ((n - min) / span) * (h - 8)).toFixed(1)}`);
  const last = pts[pts.length - 1].split(',');
  return `<svg class="mms-spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Trend from ${esc(min)} to ${esc(max)}"><polyline points="${pts.join(' ')}" fill="none" stroke="#5B2EFF" stroke-width="2"/><circle cx="${last[0]}" cy="${last[1]}" r="3.5" fill="#FF6B4A"/></svg>`;
}

export const LOGO = '<svg width="30" height="30" viewBox="0 0 48 48" role="img" aria-label="Hasan Jaffal"><rect x="25.5" y="1.5" width="12" height="12" rx="2.5" fill="#FF6B4A"/><rect x="25.5" y="19.5" width="12" height="12" rx="2.5" fill="#5B2EFF"/><rect x="25.5" y="34.5" width="12" height="12" rx="2.5" fill="#5B2EFF"/><rect x="10.5" y="34.5" width="12" height="12" rx="2.5" fill="#5B2EFF"/></svg>';
