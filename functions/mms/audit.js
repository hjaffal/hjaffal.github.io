// Audit trigger: every write to mms/data/{coll}/{docId} is logged to mms/data/activity,
// whoever made it (the MMS page, Claude, an agent). It also keeps derived data in step:
// - a milestone's status or counter change adds a status update to its history;
// - a new conversation sets each contact's lastContactedAt and, with countsFor,
//   adds 1 to that milestone's counter.

const SKIP = new Set(["activity", "agents", "settings", "status_updates", "health_daily"]);

function diffAction(before, after) {
  if (!before && after) return "create";
  if (before && !after) return "delete";
  if (!before.archived && after.archived) return "archive";
  if (before.archived && !after.archived) return "restore";
  return "update";
}

function sameValue(a, b) {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

/**
 * Pure: returns the writes to make for one change. Each write is
 * { op: "create", coll, data } or { op: "milestoneCounterAdd", code, add, source }
 * or { op: "contactTouched", id, date }.
 */
function auditWrites(coll, docId, before, after, now) {
  if (SKIP.has(coll)) return [];
  const t = now || new Date().toISOString();
  const source = (after && after._source) || (before && before._source) || "unknown";
  const writes = [];
  const changed = before && after ? Object.keys({ ...before, ...after }).filter((k) => !["updatedAt", "_source"].includes(k) && !sameValue(before[k], after[k])) : [];
  if (before && after && !changed.length) return [];
  writes.push({ op: "create", coll: "activity", data: { time: t, source, action: diffAction(before, after), collection: coll, docId, changed, before: before || null, after: after || null, undone: false } });

  if (coll === "milestones" && before && after) {
    const base = { milestoneId: docId, code: after.code || "", date: t, source };
    if (before.status !== after.status) writes.push({ op: "create", coll: "status_updates", data: { ...base, field: "status", from: before.status || "", to: after.status || "" } });
    const bc = before.counter && before.counter.current;
    const ac = after.counter && after.counter.current;
    if (after.counter && bc !== ac) writes.push({ op: "create", coll: "status_updates", data: { ...base, field: "counter", from: String(bc ?? 0), to: String(ac ?? 0) } });
    const bs = (before.steps || []).filter((s) => s.done).length;
    const as = (after.steps || []).filter((s) => s.done).length;
    if (bs !== as || (before.steps || []).length !== (after.steps || []).length) writes.push({ op: "create", coll: "status_updates", data: { ...base, field: "steps", from: `${bs}/${(before.steps || []).length}`, to: `${as}/${(after.steps || []).length}` } });
  }
  if (coll === "conversations" && !before && after) {
    for (const id of after.contactIds || []) writes.push({ op: "contactTouched", id, date: after.date || t.slice(0, 10) });
    if (after.countsFor) writes.push({ op: "milestoneCounterAdd", code: after.countsFor, add: 1, source: "system: conversation " + docId });
  }
  return writes;
}

async function applyWrites(repo, writes) {
  for (const w of writes) {
    if (w.op === "create") await repo.create(w.coll, w.data);
    else if (w.op === "contactTouched") {
      const c = await repo.get("contacts", w.id);
      if (c && (!c.lastContactedAt || c.lastContactedAt < w.date)) await repo.update("contacts", w.id, { lastContactedAt: w.date, updatedAt: new Date().toISOString(), _source: "system" });
    } else if (w.op === "milestoneCounterAdd") {
      const ms = await repo.findBy("milestones", "code", w.code);
      const m = ms.find((x) => !x.archived);
      if (m && m.counter) {
        await repo.update("milestones", m.id, { counter: { ...m.counter, current: Number(m.counter.current || 0) + w.add }, updatedAt: new Date().toISOString(), _source: w.source });
      }
    }
  }
}

module.exports = { auditWrites, applyWrites, SKIP };
