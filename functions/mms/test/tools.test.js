const { memoryRepo } = require("../repo");
const { callTool, allowedTools, TOOLS } = require("../tools");
const { auditWrites, applyWrites } = require("../audit");
const M = require("../model");

const claude = { source: "claude-chat", scopes: ["all"] };
const emailAgent = { source: "agent:email", scopes: ["email"] };

function seed() {
  return memoryRepo({
    goals: [{ id: "g2", code: "G2", title: "Launch my own AI advisory practice", year: 2027, order: 2, archived: false }],
    milestones: [
      { id: "m23", code: "G2.3", goalId: "g2", areaId: "advisory", title: "30 conversations with EU AI and operations leaders", when: "All year", qEnd: 4, status: "not started", counter: { current: 0, target: 30, unit: "conversations" }, steps: [], notes: "", order: 3, archived: false },
      { id: "m21", code: "G2.1", goalId: "g2", areaId: "advisory", title: "Method adapted into the offer", when: "Q1", qEnd: 1, status: "not started", counter: null, steps: [{ text: "Method v1 written", done: true }, { text: "Adapted into the advisory offer", done: false }], notes: "", order: 1, archived: false },
    ],
    contacts: [{ id: "c1", name: "Nour Haddad", emails: ["nour@insurer.example"], phones: ["+352621000111"], orgId: "", orgName: "", areaIds: ["proofline"], archived: false }],
  });
}

describe("model", () => {
  test("normalizePhone keeps international numbers and assumes +352", () => {
    expect(M.normalizePhone("621 123 456")).toBe("+352621123456");
    expect(M.normalizePhone("+961 3 123 456")).toBe("+9613123456");
    expect(M.normalizePhone("00971 50 123 4567")).toBe("+971501234567");
    expect(M.normalizePhone("")).toBe("");
  });
  test("whenToQuarter reads the plan's wording", () => {
    expect(M.whenToQuarter("Q1–Q2")).toBe(2);
    expect(M.whenToQuarter("Before launch (Dec 2026–Jan)")).toBe(1);
    expect(M.whenToQuarter("Mar–Jun")).toBe(2);
    expect(M.whenToQuarter("March, June, H2")).toBe(4);
    expect(M.whenToQuarter("Summer")).toBe(3);
    expect(M.whenToQuarter("By November")).toBe(4);
    expect(M.whenToQuarter("All year")).toBe(4);
  });
  test("milestoneProgress averages counter and steps; done is 100", () => {
    expect(M.milestoneProgress({ counter: { current: 15, target: 30 } })).toBe(50);
    expect(M.milestoneProgress({ steps: [{ done: true }, { done: false }] })).toBe(50);
    expect(M.milestoneProgress({ counter: { current: 30, target: 30 }, steps: [{ done: false }] })).toBe(50);
    expect(M.milestoneProgress({ status: "done" })).toBe(100);
    expect(M.milestoneProgress({})).toBe(0);
  });
  test("matchContact never matches on name alone", () => {
    const cs = [{ id: "a", name: "Alex Martin", emails: [], phones: ["+352621000222"] }];
    expect(M.matchContact(cs, { name: "Alex Martin" }).kind).toBe("possible_duplicate");
    expect(M.matchContact(cs, { name: "Someone", phone: "621 000 222" })).toMatchObject({ kind: "matched", by: "phone" });
    expect(M.matchContact(cs, { name: "Alex" }).kind).toBe("none");
  });
  test("isOverdue and needsAttention", () => {
    const m = { status: "not started", qEnd: 1 };
    expect(M.isOverdue(m, new Date("2027-04-02"), 2027)).toBe(true);
    expect(M.isOverdue(m, new Date("2027-03-02"), 2027)).toBe(false);
    expect(M.needsAttention(m, new Date("2026-12-09"), 2027)).toBe(true);
    expect(M.needsAttention({ status: "in progress", qEnd: 2 }, new Date("2026-12-09"), 2027)).toBe(false);
  });
});

describe("tools: the chat example end to end", () => {
  test("create contact, log conversation with next step, count toward G2.3", async () => {
    const repo = seed();
    const c = await callTool(repo, claude, "upsert_contact", { name: "Alex", phone: "621 555 010", organization: "Acme Logistics", area: "advisory" });
    expect(c.result).toBe("created");
    const contact = await repo.get("contacts", c.contact.id);
    expect(contact.phones).toEqual(["+352621555010"]);
    expect(contact.orgName).toBe("Acme Logistics");
    expect(contact._source).toBe("claude-chat");
    expect((await repo.list("orgs")).length).toBe(1);

    const conv = await callTool(repo, claude, "log_conversation", { contact_ids: [c.contact.id], type: "meeting", date: "2026-12-09", summary: "Advisory for her company", counts_for: "g2.3", next_steps: [{ title: "Send the advisory follow-up", due_date: "2026-12-11" }] });
    expect(conv.counted_for).toBe("G2.3");
    expect(conv.next_steps).toHaveLength(1);

    // The audit trigger does the counting and last-contact date.
    const after = await repo.get("conversations", conv.conversation.id);
    await applyWrites(repo, auditWrites("conversations", conv.conversation.id, null, after, "2026-12-09T10:00:00.000Z"));
    expect((await repo.get("milestones", "m23")).counter.current).toBe(1);
    expect((await repo.get("contacts", c.contact.id)).lastContactedAt).toBe("2026-12-09");

    const due = await callTool(repo, claude, "list_due", { days: 3650 });
    expect(due.next_steps.map((s) => s.label)).toContain("Send the advisory follow-up");

    const again = await callTool(repo, claude, "upsert_contact", { name: "Alex", phone: "+352 621 555 010" });
    expect(again).toMatchObject({ result: "matched", by: "phone" });
  });

  test("a name-only match asks instead of creating", async () => {
    const repo = seed();
    const r = await callTool(repo, claude, "upsert_contact", { name: "Nour  Haddad" });
    expect(r.result).toBe("possible_duplicate");
    expect((await repo.list("contacts")).length).toBe(1);
    const forced = await callTool(repo, claude, "upsert_contact", { name: "Nour Haddad", force_new: true });
    expect(forced.result).toBe("created");
    expect((await repo.get("contacts", forced.contact.id)).possibleDuplicateOf).toEqual(["c1"]);
  });
});

describe("tools: milestones", () => {
  test("update_milestone changes status, counter, steps and notes", async () => {
    const repo = seed();
    const r = await callTool(repo, claude, "update_milestone", { code: "G2.1", status: "in progress", complete_step: "adapted", note_append: "Offer page drafted" });
    expect(r.milestone.progress).toBe(100);
    const m = await repo.get("milestones", "m21");
    expect(m.status).toBe("in progress");
    expect(m.notes).toMatch(/Offer page drafted/);
    await expect(callTool(repo, claude, "update_milestone", { code: "G2.1", counter_add: 1 })).rejects.toThrow(/no counter/);
    const r2 = await callTool(repo, claude, "update_milestone", { code: "G2.3", counter_add: 2 });
    expect(r2.milestone.counter.current).toBe(2);
  });

  test("audit writes status updates and activity for a milestone change", () => {
    const before = { code: "G2.1", status: "not started", counter: null, steps: [{ text: "a", done: false }] };
    const after = { ...before, status: "in progress", steps: [{ text: "a", done: true }], _source: "ui" };
    const w = auditWrites("milestones", "m21", before, after, "2026-12-09T00:00:00Z");
    const colls = w.map((x) => x.coll);
    expect(colls.filter((c) => c === "status_updates")).toHaveLength(2);
    expect(w[0].data).toMatchObject({ action: "update", source: "ui", collection: "milestones" });
  });

  test("audit ignores its own collections and no-op writes", () => {
    expect(auditWrites("activity", "x", null, { a: 1 })).toEqual([]);
    expect(auditWrites("contacts", "x", { a: 1, updatedAt: "1" }, { a: 1, updatedAt: "2" })).toEqual([]);
  });

  test("list_goals flags milestones that need attention", async () => {
    const repo = seed();
    const r = await callTool(repo, claude, "list_goals", { area: "advisory" });
    expect(r.goals[0].milestones.map((m) => m.code)).toEqual(["G2.1", "G2.3"]);
  });
});

describe("tools: scopes and safety", () => {
  test("the email agent cannot touch milestones or leads", async () => {
    const repo = seed();
    const names = allowedTools(emailAgent.scopes).map((t) => t.name);
    expect(names).not.toContain("update_milestone");
    expect(names).not.toContain("upsert_lead");
    await expect(callTool(repo, emailAgent, "update_milestone", { code: "G2.1", status: "done" })).rejects.toThrow(/not allowed/);
  });
  test("no tool deletes", () => {
    expect(TOOLS.map((t) => t.name).some((n) => /delete|remove/.test(n))).toBe(false);
  });
  test("record_metric replaces the same metric and period", async () => {
    const repo = seed();
    await callTool(repo, { source: "agent:health", scopes: ["health"] }, "record_metric", { metric: "weight_kg", value: 84.1, unit: "kg", period: "2027-W02" });
    const r = await callTool(repo, { source: "agent:health", scopes: ["health"] }, "record_metric", { metric: "weight_kg", value: 83.9, unit: "kg", period: "2027-W02" });
    expect(r.result).toBe("replaced");
    expect((await repo.list("metrics")).length).toBe(1);
    await expect(callTool(repo, claude, "record_metric", { metric: "x", value: 1, period: "January" })).rejects.toThrow(/period/);
  });
  test("bad input gives a readable error", async () => {
    const repo = seed();
    await expect(callTool(repo, claude, "log_conversation", { contact_ids: ["nope"], type: "meeting", summary: "x" })).rejects.toThrow(/No contact/);
    await expect(callTool(repo, claude, "upsert_lead", { title: "X", venture: "moon" })).rejects.toThrow(/venture must be one of/);
  });
});

describe("tools: daily health data", () => {
  it("stores days, merges re-sent days, cleans names, and reports status", async () => {
    const repo = memoryRepo({});
    const ctx = { source: "agent:health", scopes: ["health"] };
    const r1 = await callTool(repo, ctx, "record_health_days", { days: [{ date: "2026-12-01", values: { steps: 9400, sleep_h: 6.84, "Resting HR": 58 } }, { date: "bad", values: { steps: 1 } }], data_as_of: "2026-12-09T07:00:00Z" });
    expect(r1).toMatchObject({ created: 1, updated: 0 });
    expect(r1.skipped).toHaveLength(1);
    const r2 = await callTool(repo, ctx, "record_health_days", { days: [{ date: "2026-12-01", values: { weight_kg: 83.4, steps: 9500 } }] });
    expect(r2).toMatchObject({ created: 0, updated: 1 });
    const d = await repo.get("health_daily", "2026-12-01");
    expect(d).toMatchObject({ steps: 9500, sleep_h: 6.84, resting_hr: 58, weight_kg: 83.4, dataAsOf: "2026-12-09T07:00:00Z" });
    const s = await callTool(repo, ctx, "health_status", {});
    expect(s).toMatchObject({ days: 1, first: "2026-12-01", last: "2026-12-01" });
    expect(s.fields).toEqual(expect.arrayContaining(["steps", "weight_kg", "resting_hr"]));
    await expect(callTool(repo, { source: "agent:mail", scopes: ["email"] }, "record_health_days", { days: [] })).rejects.toThrow();
  });
});
