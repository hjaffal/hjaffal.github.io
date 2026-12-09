// MMS tools for Claude and agents (served over MCP by mms/mcp.js).
// Every write sets _source from the caller, so the audit trigger can log who changed what.
// There is deliberately no delete tool: Claude and agents archive, the owner deletes in the UI.

const M = require("./model");
const { nowIso } = require("./repo");

const SCOPES = {
  // Claude (chat or Code) gets everything.
  all: null,
  // The email agent captures people and conversations, nothing about goals or leads.
  email: ["search", "get_record", "upsert_contact", "upsert_organization", "log_conversation", "add_next_step", "complete_next_step", "list_due", "add_link"],
  // The health agent records metrics and reads goals.
  health: ["record_health_days", "health_status", "record_metric", "list_goals", "search", "get_record"],
};

class ToolError extends Error {}

function compact(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) if (v !== undefined) out[k] = v;
  return out;
}

const str = (description, extra = {}) => ({ type: "string", description, ...extra });
const arr = (items, description) => ({ type: "array", items, description });

function today() {
  return new Date().toISOString().slice(0, 10);
}

function isDate(s) {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
}

function need(v, name) {
  if (v === undefined || v === null || (typeof v === "string" && !v.trim())) throw new ToolError(`${name} is required`);
  return typeof v === "string" ? v.trim() : v;
}

function oneOf(v, list, name) {
  if (v === undefined || v === null || v === "") return undefined;
  const x = String(v).toLowerCase();
  const found = list.find((l) => l.toLowerCase() === x);
  if (!found) throw new ToolError(`${name} must be one of: ${list.join(", ")}`);
  return found;
}

function stamp(ctx, data, isNew) {
  const t = nowIso();
  return compact({ ...data, ...(isNew ? { createdAt: t, archived: false } : {}), updatedAt: t, _source: ctx.source });
}

function brief(type, r) {
  return { type, id: r.id, label: M.labelOf(type, r), url: M.recordUrl(type, r.id) };
}

async function getOrFail(repo, type, id) {
  const coll = M.TYPE_TO_COLLECTION[type];
  if (!coll) throw new ToolError(`Unknown record type "${type}". Use one of: ${M.RECORD_TYPES.join(", ")}`);
  const r = await repo.get(coll, id);
  if (!r) throw new ToolError(`No ${type} with id ${id}`);
  return r;
}

async function milestoneByCode(repo, code) {
  const c = need(code, "code").toUpperCase();
  const all = await repo.list("milestones");
  const m = all.find((x) => String(x.code || "").toUpperCase() === c && !x.archived);
  if (!m) throw new ToolError(`No milestone ${c}. Use list_goals to see the codes.`);
  return m;
}

async function upsertOrgCore(repo, ctx, args) {
  const name = need(args.name, "name");
  const orgs = await repo.list("orgs");
  const domain = M.domainOf(args.website || "");
  const found = args.id ? { kind: "matched", org: await getOrFail(repo, "org", args.id), by: "id" } : M.matchOrg(orgs, { name, website: args.website });
  const fields = compact({
    name: args.id ? name : undefined,
    type: oneOf(args.type, M.ORG_TYPES, "type"),
    website: args.website || undefined,
    domain: domain && !M.PUBLIC_EMAIL_DOMAINS.includes(domain) ? domain : undefined,
    country: args.country || undefined,
  });
  if (found.kind === "matched") {
    const o = found.org;
    const areaIds = mergeAreas(o.areaIds, args.area);
    await repo.update("orgs", o.id, stamp(ctx, { ...fields, areaIds }, false));
    return { result: "matched", by: found.by, org: brief("org", { ...o, ...fields }) };
  }
  const data = stamp(ctx, { name, type: fields.type || "company", website: fields.website || "", domain: fields.domain || "", country: fields.country || "", areaIds: mergeAreas([], args.area) }, true);
  const id = await repo.create("orgs", data);
  return { result: "created", org: brief("org", { ...data, id }) };
}

function mergeAreas(existing, area) {
  const list = Array.isArray(existing) ? existing.slice() : [];
  const a = area ? oneOf(area, M.AREA_SLUGS, "area") : undefined;
  if (a && !list.includes(a)) list.push(a);
  return list;
}

const AREA_PROP = str("Area slug: " + M.AREA_SLUGS.join(", "), { enum: M.AREA_SLUGS });

const TOOLS = [
  {
    name: "search",
    description: "Search MMS: contacts, organizations, leads, conversations, goals and milestones. Use before creating anything, to avoid duplicates.",
    inputSchema: { type: "object", properties: { query: str("Words to look for (name, email, phone, company, milestone code like G2.3, text)"), types: arr({ type: "string", enum: M.RECORD_TYPES }, "Optional: limit to these record types") }, required: ["query"] },
    async run(repo, ctx, a) {
      const q = M.normalizeName(need(a.query, "query"));
      const qPhone = M.normalizePhone(a.query);
      const types = Array.isArray(a.types) && a.types.length ? a.types : ["contact", "org", "lead", "conversation", "goal", "milestone"];
      const out = [];
      for (const type of types) {
        const rows = await repo.list(M.TYPE_TO_COLLECTION[type]);
        for (const r of rows) {
          if (r.archived) continue;
          const hay = M.normalizeName([r.name, r.title, r.code, r.summary, r.notes, r.role, r.orgName, (r.emails || []).join(" "), r.metric].filter(Boolean).join(" "));
          const phoneHit = qPhone.length > 6 && (r.phones || []).some((p) => M.normalizePhone(p) === qPhone);
          const emailHit = (r.emails || []).some((e) => M.normalizeEmail(e) === M.normalizeEmail(a.query));
          if (phoneHit || emailHit || (q && q.split(" ").every((w) => hay.includes(w)))) out.push(brief(type, r));
          if (out.length >= 25) break;
        }
      }
      return { count: out.length, results: out };
    },
  },
  {
    name: "get_record",
    description: "Get one record with its linked records: a contact with organization, conversations, open next steps, leads and links; a milestone with its status history; and so on.",
    inputSchema: { type: "object", properties: { type: str("Record type", { enum: M.RECORD_TYPES }), id: str("Record id") }, required: ["type", "id"] },
    async run(repo, ctx, a) {
      const type = need(a.type, "type");
      const r = await getOrFail(repo, type, need(a.id, "id"));
      const linked = {};
      const of = async (coll, pred) => (await repo.list(coll)).filter((x) => !x.archived && pred(x));
      const parentIs = (t, id) => (x) => x.parent && x.parent.type === t && x.parent.id === id;
      if (type === "contact") {
        linked.organization = r.orgId ? await repo.get("orgs", r.orgId) : null;
        linked.conversations = (await of("conversations", (x) => (x.contactIds || []).includes(r.id))).sort((x, y) => String(y.date).localeCompare(String(x.date)));
        linked.next_steps = await of("next_steps", (x) => !x.done && (parentIs("contact", r.id)(x) || (x.contactIds || []).includes(r.id)));
        linked.leads = await of("leads", (x) => x.contactId === r.id);
        linked.links = await of("links", parentIs("contact", r.id));
      } else if (type === "org") {
        linked.contacts = await of("contacts", (x) => x.orgId === r.id);
        linked.leads = await of("leads", (x) => x.orgId === r.id);
        linked.conversations = await of("conversations", (x) => x.orgId === r.id);
        linked.links = await of("links", parentIs("org", r.id));
      } else if (type === "lead") {
        linked.organization = r.orgId ? await repo.get("orgs", r.orgId) : null;
        linked.contact = r.contactId ? await repo.get("contacts", r.contactId) : null;
        linked.conversations = await of("conversations", (x) => x.leadId === r.id);
        linked.next_steps = await of("next_steps", (x) => !x.done && parentIs("lead", r.id)(x));
      } else if (type === "milestone") {
        linked.goal = r.goalId ? await repo.get("goals", r.goalId) : null;
        linked.progress = M.milestoneProgress(r);
        linked.status_updates = (await repo.list("status_updates")).filter((x) => x.milestoneId === r.id).sort((x, y) => String(y.date).localeCompare(String(x.date))).slice(0, 20);
        linked.next_steps = await of("next_steps", (x) => !x.done && parentIs("milestone", r.id)(x));
        linked.links = await of("links", parentIs("milestone", r.id));
      } else if (type === "goal") {
        linked.milestones = (await of("milestones", (x) => x.goalId === r.id)).map((m) => ({ ...m, progress: M.milestoneProgress(m) }));
      } else if (type === "conversation") {
        const contacts = await repo.list("contacts");
        linked.contacts = contacts.filter((c) => (r.contactIds || []).includes(c.id));
        linked.next_steps = await of("next_steps", (x) => x.conversationId === r.id);
      }
      return { record: { ...r, url: M.recordUrl(type, r.id) }, linked };
    },
  },
  {
    name: "upsert_contact",
    description: "Find or create a person. Matches by email, then phone (sure matches: the contact is updated). A name-only match returns possible_duplicate with candidates and creates nothing, unless force_new is true. Pass id to update a known contact.",
    inputSchema: { type: "object", properties: {
      id: str("Existing contact id, to update it"), name: str("Full name"), email: str("Email address"), phone: str("Phone; without a country code it is taken as Luxembourg +352"),
      role: str("Job title or role"), organization: str("Organization name; found or created"), org_id: str("Organization id, if known"),
      area: AREA_PROP, how_we_met: str("How Hasan met them"), force_new: { type: "boolean", description: "Create even if a contact with the same name exists" },
    }, required: ["name"] },
    async run(repo, ctx, a) {
      const name = need(a.name, "name");
      let org = null;
      if (a.org_id) { const o = await getOrFail(repo, "org", a.org_id); org = { id: o.id, label: o.name }; }
      else if (a.organization) org = (await upsertOrgCore(repo, ctx, { name: a.organization, website: M.domainOf(a.email || ""), area: a.area })).org;
      const contacts = await repo.list("contacts");
      let found = a.id ? { kind: "matched", contact: await getOrFail(repo, "contact", a.id), by: "id" } : M.matchContact(contacts, { name, email: a.email, phone: a.phone });
      if (found.kind === "possible_duplicate" && !a.force_new) {
        return { result: "possible_duplicate", message: "A contact with this name exists. Ask Hasan whether it is the same person; then call again with id (same person) or force_new: true (different person).", candidates: found.candidates.map((c) => ({ ...brief("contact", c), orgName: c.orgName || "", emails: c.emails || [], phones: c.phones || [] })) };
      }
      const email = M.normalizeEmail(a.email);
      const phone = M.normalizePhone(a.phone);
      if (found.kind === "matched") {
        const c = found.contact;
        const emails = (c.emails || []).slice();
        if (email && !emails.map(M.normalizeEmail).includes(email)) emails.push(email);
        const phones = (c.phones || []).slice();
        if (phone && !phones.map((p) => M.normalizePhone(p)).includes(phone)) phones.push(phone);
        const patch = compact({
          name: a.id ? name : undefined, emails, phones, role: a.role || undefined,
          orgId: org ? org.id : undefined, orgName: org ? org.label : undefined,
          howWeMet: a.how_we_met || undefined, areaIds: mergeAreas(c.areaIds, a.area),
        });
        await repo.update("contacts", c.id, stamp(ctx, patch, false));
        return { result: "matched", by: found.by, contact: brief("contact", { ...c, ...patch }) };
      }
      const data = stamp(ctx, {
        name, emails: email ? [email] : [], phones: phone ? [phone] : [], role: a.role || "",
        orgId: org ? org.id : "", orgName: org ? org.label : "", howWeMet: a.how_we_met || "",
        areaIds: mergeAreas([], a.area), lastContactedAt: "", possibleDuplicateOf: found.kind === "possible_duplicate" ? found.candidates.map((x) => x.id) : [],
      }, true);
      const id = await repo.create("contacts", data);
      return { result: "created", contact: brief("contact", { ...data, id }), organization: org };
    },
  },
  {
    name: "upsert_organization",
    description: "Find or create an organization (company, university, federation, insurer). Matches by website domain, then exact name.",
    inputSchema: { type: "object", properties: { id: str("Existing organization id, to update it"), name: str("Name"), type: str("Type", { enum: M.ORG_TYPES }), website: str("Website"), country: str("Country"), area: AREA_PROP }, required: ["name"] },
    async run(repo, ctx, a) {
      return upsertOrgCore(repo, ctx, a);
    },
  },
  {
    name: "log_conversation",
    description: "Log a conversation (meeting, call, email, chat, event) with one or more contacts, with optional next steps. Set counts_for to a milestone code (for example G2.3) only when Hasan says it counts toward that milestone: its counter goes up by 1.",
    inputSchema: { type: "object", properties: {
      contact_ids: arr({ type: "string" }, "Contact ids (use upsert_contact first)"), type: str("Type", { enum: M.CONVERSATION_TYPES }),
      date: str("YYYY-MM-DD, default today"), summary: str("What was discussed, in Hasan's words"), org_id: str("Organization id"), lead_id: str("Lead id"),
      area: AREA_PROP, counts_for: str("Milestone code this counts toward, e.g. G2.3"), email_thread_url: str("Link to the email thread"),
      next_steps: arr({ type: "object", properties: { title: str("What to do"), due_date: str("YYYY-MM-DD"), whose_move: str("mine or theirs", { enum: ["mine", "theirs"] }) }, required: ["title"] }, "Next steps from the conversation"),
    }, required: ["contact_ids", "type", "summary"] },
    async run(repo, ctx, a) {
      const contactIds = need(a.contact_ids, "contact_ids");
      if (!Array.isArray(contactIds) || !contactIds.length) throw new ToolError("contact_ids needs at least one id");
      const contacts = [];
      for (const id of contactIds) contacts.push(await getOrFail(repo, "contact", id));
      const date = a.date ? a.date : today();
      if (!isDate(date)) throw new ToolError("date must be YYYY-MM-DD");
      let countsFor;
      if (a.counts_for) countsFor = (await milestoneByCode(repo, a.counts_for)).code;
      if (a.lead_id) await getOrFail(repo, "lead", a.lead_id);
      const orgId = a.org_id || contacts[0].orgId || "";
      const areaIds = mergeAreas(contacts.flatMap((c) => c.areaIds || []).filter((v, i, s) => s.indexOf(v) === i), a.area);
      const data = stamp(ctx, {
        date, type: oneOf(a.type, M.CONVERSATION_TYPES, "type"), summary: need(a.summary, "summary"),
        contactIds, contactNames: contacts.map((c) => c.name), orgId, leadId: a.lead_id || "", areaIds,
        countsFor: countsFor || "", emailThreadUrl: a.email_thread_url || "",
      }, true);
      const id = await repo.create("conversations", data);
      const steps = [];
      for (const s of a.next_steps || []) {
        if (s.due_date && !isDate(s.due_date)) throw new ToolError("next_steps due_date must be YYYY-MM-DD");
        const sd = stamp(ctx, { title: need(s.title, "next step title"), dueDate: s.due_date || "", done: false, doneAt: "", whoseMove: s.whose_move === "theirs" ? "theirs" : "mine", parent: { type: "contact", id: contactIds[0] }, contactIds, conversationId: id, areaIds }, true);
        const sid = await repo.create("next_steps", sd);
        steps.push(brief("next_step", { ...sd, id: sid }));
      }
      return { result: "created", conversation: brief("conversation", { ...data, id }), next_steps: steps, counted_for: countsFor || null };
    },
  },
  {
    name: "add_next_step",
    description: "Add a next step (a to-do with an optional due date) to a contact, organization, lead, milestone or conversation.",
    inputSchema: { type: "object", properties: { title: str("What to do"), due_date: str("YYYY-MM-DD"), whose_move: str("mine or theirs", { enum: ["mine", "theirs"] }), parent_type: str("Record type it belongs to", { enum: ["contact", "org", "lead", "milestone", "conversation"] }), parent_id: str("Record id") }, required: ["title", "parent_type", "parent_id"] },
    async run(repo, ctx, a) {
      const parent = await getOrFail(repo, need(a.parent_type, "parent_type"), need(a.parent_id, "parent_id"));
      if (a.due_date && !isDate(a.due_date)) throw new ToolError("due_date must be YYYY-MM-DD");
      const data = stamp(ctx, { title: need(a.title, "title"), dueDate: a.due_date || "", done: false, doneAt: "", whoseMove: a.whose_move === "theirs" ? "theirs" : "mine", parent: { type: a.parent_type, id: parent.id }, areaIds: parent.areaIds || (parent.areaId ? [parent.areaId] : []) }, true);
      const id = await repo.create("next_steps", data);
      return { result: "created", next_step: brief("next_step", { ...data, id }) };
    },
  },
  {
    name: "complete_next_step",
    description: "Mark a next step as done.",
    inputSchema: { type: "object", properties: { id: str("Next step id") }, required: ["id"] },
    async run(repo, ctx, a) {
      const s = await getOrFail(repo, "next_step", need(a.id, "id"));
      await repo.update("next_steps", s.id, stamp(ctx, { done: true, doneAt: nowIso() }, false));
      return { result: "done", next_step: brief("next_step", s) };
    },
  },
  {
    name: "upsert_lead",
    description: "Create a lead (a sales opportunity) or change one: stage, value, next step date. Pass id to update.",
    inputSchema: { type: "object", properties: {
      id: str("Existing lead id"), title: str("Short title, e.g. 'AI value assessment, <company>'"), venture: AREA_PROP, stage: str("Stage", { enum: M.LEAD_STAGES }),
      org_id: str("Organization id"), contact_id: str("Main contact id"), value_eur: { type: "number", description: "Estimated value in EUR" },
      next_step_date: str("YYYY-MM-DD"), milestone_code: str("Milestone it serves, e.g. G1.6"), lost_reason: str("Why it was lost"),
    } },
    async run(repo, ctx, a) {
      let milestoneId;
      if (a.milestone_code) milestoneId = (await milestoneByCode(repo, a.milestone_code)).id;
      if (a.org_id) await getOrFail(repo, "org", a.org_id);
      let contactName;
      if (a.contact_id) contactName = (await getOrFail(repo, "contact", a.contact_id)).name;
      if (a.next_step_date && !isDate(a.next_step_date)) throw new ToolError("next_step_date must be YYYY-MM-DD");
      const fields = compact({
        title: a.title || undefined, venture: oneOf(a.venture, M.AREA_SLUGS, "venture"), stage: oneOf(a.stage, M.LEAD_STAGES, "stage"),
        orgId: a.org_id || undefined, contactId: a.contact_id || undefined, contactName, valueEur: typeof a.value_eur === "number" ? a.value_eur : undefined,
        nextStepDate: a.next_step_date || undefined, milestoneId, lostReason: a.lost_reason || undefined,
      });
      if (a.id) {
        const l = await getOrFail(repo, "lead", a.id);
        await repo.update("leads", l.id, stamp(ctx, fields, false));
        return { result: "updated", lead: brief("lead", { ...l, ...fields }) };
      }
      if (!fields.title) throw new ToolError("title is required for a new lead");
      if (!fields.venture) throw new ToolError("venture is required for a new lead");
      const data = stamp(ctx, { stage: "new", orgId: "", contactId: "", valueEur: 0, nextStepDate: "", milestoneId: "", lostReason: "", ...fields }, true);
      const id = await repo.create("leads", data);
      return { result: "created", lead: brief("lead", { ...data, id }) };
    },
  },
  {
    name: "update_milestone",
    description: "Update a 2027 milestone by its code (e.g. G3.1): status, counter, steps, notes. Status changes and counter changes are logged in its history.",
    inputSchema: { type: "object", properties: {
      code: str("Milestone code, e.g. G2.3"), status: str("New status", { enum: M.STATUSES }),
      counter_add: { type: "number", description: "Add to the counter (e.g. 1)" }, counter_set: { type: "number", description: "Set the counter to this value" },
      note_append: str("Text to add to the milestone's notes (dated automatically)"), add_step: str("A new step to add"), complete_step: str("Text (or start of text) of a step to tick off"),
    }, required: ["code"] },
    async run(repo, ctx, a) {
      const m = await milestoneByCode(repo, a.code);
      const patch = {};
      if (a.status) patch.status = oneOf(a.status, M.STATUSES, "status");
      if (a.counter_add !== undefined || a.counter_set !== undefined) {
        if (!m.counter) throw new ToolError(`${m.code} has no counter. Use steps or notes instead.`);
        const cur = Number(m.counter.current || 0);
        const next = a.counter_set !== undefined ? Number(a.counter_set) : cur + Number(a.counter_add);
        if (!Number.isFinite(next) || next < 0) throw new ToolError("counter must stay a number of 0 or more");
        patch.counter = { ...m.counter, current: Math.round(next * 100) / 100 };
      }
      const steps = Array.isArray(m.steps) ? m.steps.map((s) => ({ ...s })) : [];
      if (a.add_step) steps.push({ text: a.add_step.trim(), done: false });
      if (a.complete_step) {
        const t = a.complete_step.trim().toLowerCase();
        const s = steps.find((x) => !x.done && x.text.toLowerCase().startsWith(t)) || steps.find((x) => !x.done && x.text.toLowerCase().includes(t));
        if (!s) throw new ToolError(`No open step matching "${a.complete_step}" in ${m.code}`);
        s.done = true;
      }
      if (a.add_step || a.complete_step) patch.steps = steps;
      if (a.note_append) patch.notes = ((m.notes ? m.notes + "\n" : "") + today() + ": " + a.note_append.trim());
      if (!Object.keys(patch).length) throw new ToolError("Nothing to change");
      await repo.update("milestones", m.id, stamp(ctx, patch, false));
      const after = { ...m, ...patch };
      return { result: "updated", milestone: { ...brief("milestone", after), status: after.status, progress: M.milestoneProgress(after), counter: after.counter || null } };
    },
  },
  {
    name: "list_goals",
    description: "List goals and their milestones (code, status, progress, due, overdue or needs-attention flags), optionally for one area.",
    inputSchema: { type: "object", properties: { area: AREA_PROP, attention_only: { type: "boolean", description: "Only milestones at risk, overdue, or due this quarter and not started" } } },
    async run(repo, ctx, a) {
      const area = a.area ? oneOf(a.area, M.AREA_SLUGS, "area") : undefined;
      const goals = (await repo.list("goals")).filter((g) => !g.archived).sort((x, y) => (x.order || 0) - (y.order || 0));
      const ms = (await repo.list("milestones")).filter((m) => !m.archived && (!area || m.areaId === area));
      const now = new Date();
      const out = goals.map((g) => {
        const mine = ms.filter((m) => m.goalId === g.id).sort((x, y) => (x.order || 0) - (y.order || 0))
          .filter((m) => !a.attention_only || M.needsAttention(m, now, g.year || 2027))
          .map((m) => compact({ code: m.code, title: m.title, when: m.when, area: m.areaId, status: m.status, progress: M.milestoneProgress(m), counter: m.counter || undefined, overdue: M.isOverdue(m, now, g.year || 2027), needs_attention: M.needsAttention(m, now, g.year || 2027), url: M.recordUrl("milestone", m.id) }));
        return { code: g.code, title: g.title, progress: M.goalProgress(ms.filter((m) => m.goalId === g.id)), milestones: mine };
      }).filter((g) => g.milestones.length);
      return { goals: out };
    },
  },
  {
    name: "list_due",
    description: "Open next steps that are overdue or due in the next N days (default 7), across all areas.",
    inputSchema: { type: "object", properties: { days: { type: "number", description: "Look ahead this many days (default 7)" } } },
    async run(repo, ctx, a) {
      const days = Number.isFinite(Number(a.days)) ? Number(a.days) : 7;
      const limit = new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
      const t = today();
      const steps = (await repo.list("next_steps")).filter((s) => !s.archived && !s.done && s.dueDate && s.dueDate <= limit)
        .sort((x, y) => x.dueDate.localeCompare(y.dueDate))
        .map((s) => ({ ...brief("next_step", s), due: s.dueDate, overdue: s.dueDate < t, whose_move: s.whoseMove, parent: s.parent }));
      return { today: t, count: steps.length, next_steps: steps };
    },
  },
  {
    name: "add_link",
    description: "Attach a link (Google Drive, GitHub, any web page) to a record.",
    inputSchema: { type: "object", properties: { title: str("Title"), url: str("https:// URL"), kind: str("Kind", { enum: M.LINK_KINDS }), parent_type: str("Record type", { enum: ["contact", "org", "lead", "milestone", "goal", "conversation"] }), parent_id: str("Record id") }, required: ["url", "parent_type", "parent_id"] },
    async run(repo, ctx, a) {
      const url = need(a.url, "url");
      if (!/^https?:\/\//i.test(url)) throw new ToolError("url must start with https://");
      const parent = await getOrFail(repo, need(a.parent_type, "parent_type"), need(a.parent_id, "parent_id"));
      const kind = oneOf(a.kind, M.LINK_KINDS, "kind") || (/drive\.google|docs\.google/.test(url) ? "drive" : /github\.com/.test(url) ? "github" : "web");
      const data = stamp(ctx, { title: a.title || url, url, kind, parent: { type: a.parent_type, id: parent.id } }, true);
      const id = await repo.create("links", data);
      return { result: "created", link: brief("link", { ...data, id }) };
    },
  },
  {
    name: "record_metric",
    description: "Record a health or family metric snapshot, e.g. weight_kg 82.4 for 2027-W03, steps_avg 9400, run_km 22, sleep_h 6.8. One value per metric and period: recording again replaces it.",
    inputSchema: { type: "object", properties: { metric: str("Metric name, snake_case, e.g. weight_kg, steps_avg, run_km, sleep_h"), value: { type: "number", description: "Value" }, unit: str("Unit, e.g. kg, steps, km, h"), period: str("Period: a week like 2027-W03, a month like 2027-01, or a date"), area: AREA_PROP, data_as_of: str("When the source data was last synced (ISO date-time), if known"), note: str("Optional note") }, required: ["metric", "value", "period"] },
    async run(repo, ctx, a) {
      const metric = need(a.metric, "metric").toLowerCase().replace(/[^a-z0-9_]/g, "_");
      const value = Number(a.value);
      if (!Number.isFinite(value)) throw new ToolError("value must be a number");
      const period = need(a.period, "period");
      if (!/^\d{4}-(W\d{2}|\d{2})(-\d{2})?$/.test(period)) throw new ToolError("period must look like 2027-W03, 2027-01 or 2027-01-15");
      const area = a.area ? oneOf(a.area, M.AREA_SLUGS, "area") : "health";
      const id = `${metric}__${period}`;
      const existing = await repo.get("metrics", id);
      const data = stamp(ctx, { metric, value, unit: a.unit || "", period, areaId: area, dataAsOf: a.data_as_of || "", note: a.note || "", createdAt: existing ? existing.createdAt : nowIso(), archived: false }, false);
      await repo.set("metrics", id, data);
      return { result: existing ? "replaced" : "created", metric: brief("metric", { ...data, id }) };
    },
  },
  {
    name: "record_health_days",
    description: "Store daily Apple Health figures in MMS, one entry per day (up to 120 days per call; recording a day again overwrites the figures you send and keeps the others). Use the standard names where they fit: " + M.HEALTH_FIELDS.map((f) => `${f.key} (${f.unit})`).join(", ") + ". Any other numeric snake_case name is kept too. Send totals for the day (steps, distance, energy, minutes) and the day's value for rates (resting_hr, hrv_ms) and body measures. sleep_h is the night that ended that morning.",
    inputSchema: { type: "object", properties: {
      days: arr({ type: "object", properties: { date: str("YYYY-MM-DD"), values: { type: "object", description: "Metric name to number, e.g. {\"steps\": 9400, \"sleep_h\": 6.9}", additionalProperties: { type: "number" } } }, required: ["date", "values"] }, "Days to store"),
      data_as_of: str("When healthmcp last synced from the phone (ISO date-time), if known"),
      source: str("Where the figures come from, default 'apple-health'"),
    }, required: ["days"] },
    async run(repo, ctx, a) {
      const days = need(a.days, "days");
      if (!Array.isArray(days) || !days.length) throw new ToolError("days needs at least one day");
      if (days.length > 120) throw new ToolError("At most 120 days per call; send the rest in another call");
      const out = { created: 0, updated: 0, skipped: [] };
      for (const d of days) {
        if (!d || !isDate(d.date)) { out.skipped.push({ date: d && d.date, reason: "date must be YYYY-MM-DD" }); continue; }
        const values = M.cleanHealthValues(d.values);
        if (!Object.keys(values).length) { out.skipped.push({ date: d.date, reason: "no numeric values" }); continue; }
        const existing = await repo.get("health_daily", d.date);
        const data = { date: d.date, ...(existing || {}), ...values, origin: a.source || (existing && existing.origin) || "apple-health", dataAsOf: a.data_as_of || (existing && existing.dataAsOf) || "", updatedAt: nowIso(), _source: ctx.source };
        delete data.id;
        if (!existing) data.createdAt = data.updatedAt;
        await repo.set("health_daily", d.date, data);
        existing ? out.updated++ : out.created++;
      }
      return { result: "stored", ...out };
    },
  },
  {
    name: "health_status",
    description: "What health data MMS already has: first and last day stored, number of days, the fields present and when the phone last synced. Call it before a sync to know which days to send.",
    inputSchema: { type: "object", properties: {} },
    async run(repo) {
      const rows = (await repo.list("health_daily")).sort((x, y) => String(x.date).localeCompare(String(y.date)));
      const fields = new Set();
      for (const r of rows) for (const k of Object.keys(r)) if (typeof r[k] === "number") fields.add(k);
      return { days: rows.length, first: rows[0] ? rows[0].date : null, last: rows.length ? rows[rows.length - 1].date : null, fields: [...fields].sort(), data_as_of: rows.map((r) => r.dataAsOf || "").sort().pop() || null };
    },
  },
  {
    name: "archive_record",
    description: "Archive a record (hide it). Nothing is deleted; Hasan can restore or delete it in MMS.",
    inputSchema: { type: "object", properties: { type: str("Record type", { enum: M.RECORD_TYPES }), id: str("Record id") }, required: ["type", "id"] },
    async run(repo, ctx, a) {
      const r = await getOrFail(repo, need(a.type, "type"), need(a.id, "id"));
      await repo.update(M.TYPE_TO_COLLECTION[a.type], r.id, stamp(ctx, { archived: true }, false));
      return { result: "archived", record: brief(a.type, r) };
    },
  },
];

function allowedTools(scopes) {
  const list = scopes && scopes.length ? scopes : ["all"];
  if (list.includes("all")) return TOOLS;
  const names = new Set(list.flatMap((s) => SCOPES[s] || []));
  return TOOLS.filter((t) => names.has(t.name));
}

async function callTool(repo, ctx, name, args) {
  const tool = allowedTools(ctx.scopes).find((t) => t.name === name);
  if (!tool) throw new ToolError(`Tool "${name}" does not exist or is not allowed for this connection`);
  return tool.run(repo, ctx, args || {});
}

module.exports = { TOOLS, SCOPES, allowedTools, callTool, ToolError, compact };
