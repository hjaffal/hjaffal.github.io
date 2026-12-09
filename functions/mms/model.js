// MMS model: constants, normalising, matching and progress.
// Mirrored for the browser in assets/js/mms/model.js; tests/unit/mms-model-parity.test.js
// checks that both copies behave the same. Change both together.

const AREAS = [
  { slug: "proofline", name: "Proofline Partners", short: "Proofline", goal: 1 },
  { slug: "advisory", name: "Advisory", short: "Advisory", goal: 2 },
  { slug: "teaching", name: "Teaching", short: "Teaching", goal: 3 },
  { slug: "sportops", name: "SportOps", short: "SportOps", goal: 4 },
  { slug: "writing", name: "Writing", short: "Writing", goal: 5 },
  { slug: "health", name: "Health", short: "Health", goal: 6 },
  { slug: "family", name: "Family", short: "Family", goal: 6 },
];
const AREA_SLUGS = AREAS.map((a) => a.slug);
const STATUSES = ["not started", "in progress", "at risk", "done", "dropped"];
const TAGS = ["Plan", "Research", "Learn", "Study", "Connect", "Execute"];
const LEAD_STAGES = ["new", "contacted", "meeting", "proposal", "won", "lost"];
const CONVERSATION_TYPES = ["meeting", "call", "email", "chat", "event"];
const ORG_TYPES = ["company", "university", "federation", "insurer", "other"];
const LINK_KINDS = ["drive", "github", "web"];
const RECORD_TYPES = ["goal", "milestone", "org", "contact", "lead", "conversation", "next_step", "link", "metric"];
const TYPE_TO_COLLECTION = {
  goal: "goals", milestone: "milestones", org: "orgs", contact: "contacts", lead: "leads",
  conversation: "conversations", next_step: "next_steps", link: "links", metric: "metrics",
};
const SITE_URL = "https://hasanjaffal.com/MMS/";

// Daily health figures (collection health_daily, one document per date). Other numeric
// snake_case names are kept as well, so new kinds of data need no schema change.
// better: which direction is good (up, down, or "" when neither).
const HEALTH_FIELDS = [
  { key: "steps", label: "Steps", unit: "steps", agg: "sum", better: "up", group: "activity" },
  { key: "distance_km", label: "Walking and running distance", unit: "km", agg: "sum", better: "up", group: "activity" },
  { key: "active_kcal", label: "Active energy", unit: "kcal", agg: "sum", better: "up", group: "activity" },
  { key: "exercise_min", label: "Exercise", unit: "min", agg: "sum", better: "up", group: "activity" },
  { key: "run_km", label: "Running", unit: "km", agg: "sum", better: "up", group: "training" },
  { key: "run_min", label: "Running time", unit: "min", agg: "sum", better: "up", group: "training" },
  { key: "workout_min", label: "Workouts", unit: "min", agg: "sum", better: "up", group: "training" },
  { key: "sleep_h", label: "Sleep", unit: "h", agg: "avg", better: "up", group: "sleep", target: 7 },
  { key: "sleep_deep_h", label: "Deep sleep", unit: "h", agg: "avg", better: "up", group: "sleep" },
  { key: "sleep_rem_h", label: "REM sleep", unit: "h", agg: "avg", better: "up", group: "sleep" },
  { key: "resting_hr", label: "Resting heart rate", unit: "bpm", agg: "avg", better: "down", group: "heart" },
  { key: "hrv_ms", label: "Heart rate variability", unit: "ms", agg: "avg", better: "up", group: "heart" },
  { key: "vo2max", label: "Cardio fitness (VO2 max)", unit: "ml/kg/min", agg: "avg", better: "up", group: "heart" },
  { key: "weight_kg", label: "Weight", unit: "kg", agg: "avg", better: "down", group: "body" },
  { key: "body_fat_pct", label: "Body fat", unit: "%", agg: "avg", better: "down", group: "body" },
];
const HEALTH_RESERVED = ["date", "createdAt", "updatedAt", "dataAsOf", "origin", "_source", "archived"];
function cleanHealthValues(values) {
  const out = {};
  for (const [k0, v] of Object.entries(values || {})) {
    const k = String(k0).toLowerCase().replace(/[^a-z0-9_]/g, "_");
    const n = Number(v);
    if (!/^[a-z][a-z0-9_]{0,40}$/.test(k) || HEALTH_RESERVED.includes(k) || v === null || v === "" || !Number.isFinite(n)) continue;
    out[k] = Math.round(n * 100) / 100;
  }
  return out;
}

function clean(s) {
  return typeof s === "string" ? s.trim() : "";
}

function normalizeEmail(email) {
  return clean(email).toLowerCase();
}

// Phone numbers are stored in international form: "+" and digits only.
// A number without a country code is taken as Luxembourg (+352).
function normalizePhone(phone, defaultCountry = "352") {
  let p = clean(phone);
  if (!p) return "";
  const plus = p.startsWith("+");
  p = p.replace(/[^\d]/g, "");
  if (!p) return "";
  if (plus) return "+" + p;
  if (p.startsWith("00")) return "+" + p.slice(2);
  return "+" + defaultCountry + p;
}

function normalizeName(name) {
  return clean(name)
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function domainOf(value) {
  const v = clean(value).toLowerCase();
  if (!v) return "";
  if (v.includes("@") && !v.includes("/")) return v.split("@").pop();
  return v.replace(/^[a-z]+:\/\//, "").replace(/^www\./, "").split(/[/?#:]/)[0];
}

const PUBLIC_EMAIL_DOMAINS = ["gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com", "yahoo.com", "icloud.com", "me.com", "proton.me", "protonmail.com", "pt.lu", "gmx.de", "gmx.net", "web.de"];

/**
 * Finds a contact. Email, then phone, are sure matches. A name alone is only
 * a possible duplicate: the caller must never merge on a name match.
 * @returns {{kind:"matched", contact, by} | {kind:"possible_duplicate", candidates} | {kind:"none"}}
 */
function matchContact(contacts, input) {
  const live = (contacts || []).filter((c) => !c.archived);
  const email = normalizeEmail(input.email);
  if (email) {
    const c = live.find((x) => (x.emails || []).map(normalizeEmail).includes(email));
    if (c) return { kind: "matched", contact: c, by: "email" };
  }
  const phone = normalizePhone(input.phone);
  if (phone) {
    const c = live.find((x) => (x.phones || []).map((p) => normalizePhone(p)).includes(phone));
    if (c) return { kind: "matched", contact: c, by: "phone" };
  }
  const name = normalizeName(input.name);
  if (name) {
    const candidates = live.filter((x) => normalizeName(x.name) === name);
    if (candidates.length) return { kind: "possible_duplicate", candidates };
  }
  return { kind: "none" };
}

/** Finds an organization by website or email domain, then by exact name. */
function matchOrg(orgs, input) {
  const live = (orgs || []).filter((o) => !o.archived);
  const domain = domainOf(input.website || input.domain || "");
  if (domain && !PUBLIC_EMAIL_DOMAINS.includes(domain)) {
    const o = live.find((x) => x.domain && x.domain === domain);
    if (o) return { kind: "matched", org: o, by: "domain" };
  }
  const name = normalizeName(input.name);
  if (name) {
    const o = live.find((x) => normalizeName(x.name) === name);
    if (o) return { kind: "matched", org: o, by: "name" };
  }
  return { kind: "none" };
}

/**
 * Progress of a milestone, 0 to 100. A counter and steps each count as one
 * part; progress is their average. Done is 100; a milestone with neither is 0.
 */
function milestoneProgress(m) {
  if (!m) return 0;
  if (m.status === "done") return 100;
  const parts = [];
  const c = m.counter;
  if (c && Number(c.target) > 0) parts.push(Math.min(1, Math.max(0, Number(c.current || 0) / Number(c.target))));
  const steps = Array.isArray(m.steps) ? m.steps : [];
  if (steps.length) parts.push(steps.filter((s) => s.done).length / steps.length);
  if (!parts.length) return 0;
  return Math.round((parts.reduce((a, b) => a + b, 0) / parts.length) * 100);
}

function goalProgress(milestones) {
  const live = (milestones || []).filter((m) => !m.archived && m.status !== "dropped");
  if (!live.length) return 0;
  return Math.round(live.reduce((a, m) => a + milestoneProgress(m), 0) / live.length);
}

// Quarter in which a milestone is due, 1 to 4, from its qEnd or "when" text.
function quarterEnd(m) {
  if (m && Number(m.qEnd) >= 1 && Number(m.qEnd) <= 4) return Number(m.qEnd);
  return whenToQuarter(m && m.when);
}

const MONTH_Q = { jan: 1, feb: 1, mar: 1, apr: 2, may: 2, jun: 2, jul: 3, aug: 3, sep: 3, oct: 4, nov: 4, dec: 4 };

function whenToQuarter(when) {
  const w = clean(when).toLowerCase();
  if (!w) return 4;
  const qs = [...w.matchAll(/q([1-4])/g)].map((x) => Number(x[1]));
  if (qs.length) return Math.max(...qs);
  if (/h1/.test(w)) return 2;
  if (/h2|all year|monthly|every|weekly|by end/.test(w)) return 4;
  if (/summer/.test(w)) return 3;
  // "Before launch (Dec 2026–Jan)": the last month named decides.
  const months = [...w.matchAll(/(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/g)].map((x) => x[1]);
  if (months.length) {
    const last = months[months.length - 1];
    // A December that precedes January belongs to the previous year.
    if (last === "dec" && months.includes("jan")) return 1;
    return MONTH_Q[last];
  }
  return 4;
}

/** Year quarter (1-4) of a date, or 0 when the date is before the year. */
function currentQuarter(date, year) {
  const d = date instanceof Date ? date : new Date(date);
  if (d.getFullYear() < year) return 0;
  if (d.getFullYear() > year) return 5;
  return Math.floor(d.getMonth() / 3) + 1;
}

/** Due quarter is over and the milestone is not done or dropped. */
function isOverdue(m, date, year) {
  if (!m || m.status === "done" || m.status === "dropped") return false;
  return currentQuarter(date, year || m.year || 2027) > quarterEnd(m);
}

function needsAttention(m, date, year) {
  if (!m || m.archived) return false;
  if (m.status === "at risk") return true;
  if (isOverdue(m, date, year)) return true;
  const cq = Math.max(1, currentQuarter(date, year || m.year || 2027));
  return quarterEnd(m) === cq && m.status === "not started";
}

function recordUrl(type, id) {
  return SITE_URL + "#" + type.replace("_", "-") + "-" + id;
}

function labelOf(type, r) {
  if (!r) return "";
  switch (type) {
    case "milestone": return (r.code ? r.code + " " : "") + (r.title || "");
    case "goal": return (r.code ? r.code + " " : "") + (r.title || "");
    case "contact": return r.name || "";
    case "org": return r.name || "";
    case "lead": return r.title || "";
    case "conversation": return (r.date || "") + " " + (r.type || "") + ": " + String(r.summary || "").slice(0, 80);
    case "next_step": return r.title || "";
    case "link": return r.title || r.url || "";
    case "metric": return (r.metric || "") + " " + (r.value ?? "") + " " + (r.unit || "");
    default: return r.name || r.title || r.id || "";
  }
}

module.exports = {
  AREAS, AREA_SLUGS, STATUSES, TAGS, LEAD_STAGES, CONVERSATION_TYPES, ORG_TYPES, LINK_KINDS,
  RECORD_TYPES, TYPE_TO_COLLECTION, SITE_URL, PUBLIC_EMAIL_DOMAINS, HEALTH_FIELDS, cleanHealthValues,
  normalizeEmail, normalizePhone, normalizeName, domainOf,
  matchContact, matchOrg, milestoneProgress, goalProgress,
  quarterEnd, whenToQuarter, currentQuarter, isOverdue, needsAttention, recordUrl, labelOf,
};
