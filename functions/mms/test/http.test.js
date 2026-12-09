const crypto = require("crypto");
const { memoryRepo } = require("../repo");
const { createHandler, sha256 } = require("../http");
const { renderProgress } = require("../progressExport");

function mockRes() {
  const res = { statusCode: 200, headers: {}, body: undefined, redirectTo: null };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  res.send = (b) => { res.body = b; return res; };
  res.set = (k, v) => { res.headers[k.toLowerCase()] = v; return res; };
  res.type = () => res;
  res.redirect = (c, u) => { res.statusCode = c; res.redirectTo = u; return res; };
  return res;
}

function req(method, path, { headers = {}, body, query } = {}) {
  return { method, path, url: path, headers: { host: "mms-abc-ew.a.run.app", ...headers }, body, query: query || {} };
}

const b64url = (buf) => buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

function setup() {
  const repo = memoryRepo({ milestones: [{ id: "m", code: "G2.3", goalId: "g", areaId: "advisory", title: "30 conversations", status: "not started", counter: { current: 0, target: 30 }, archived: false }], goals: [{ id: "g", code: "G2", title: "Advisory", archived: false }] });
  const top = memoryRepo();
  const verifyOwnerIdToken = async (t) => {
    if (t === "owner-id-token") return { email: "jaftalks@gmail.com", email_verified: true };
    const e = new Error("no"); e.statusCode = t ? 403 : 401; throw e;
  };
  return { repo, top, handler: createHandler({ repo, top, verifyOwnerIdToken }) };
}

async function call(h, r) {
  const res = mockRes();
  await h(r, res);
  return res;
}

describe("OAuth 2.1 flow for claude.ai", () => {
  test("register, authorize, complete as owner, exchange code with PKCE, call MCP, refresh", async () => {
    const { handler } = setup();
    const meta = await call(handler, req("GET", "/.well-known/oauth-authorization-server"));
    expect(meta.body.token_endpoint).toBe("https://mms-abc-ew.a.run.app/token");
    const prm = await call(handler, req("GET", "/.well-known/oauth-protected-resource"));
    expect(prm.body.resource).toBe("https://mms-abc-ew.a.run.app/mcp");

    const reg = await call(handler, req("POST", "/register", { body: { client_name: "Claude", redirect_uris: ["https://claude.ai/api/mcp/auth_callback"] } }));
    expect(reg.statusCode).toBe(201);
    const clientId = reg.body.client_id;

    const verifier = b64url(crypto.randomBytes(32));
    const challenge = b64url(crypto.createHash("sha256").update(verifier).digest());
    const auth = await call(handler, req("GET", "/authorize", { query: { response_type: "code", client_id: clientId, redirect_uri: "https://claude.ai/api/mcp/auth_callback", code_challenge: challenge, code_challenge_method: "S256", state: "xyz" } }));
    expect(auth.statusCode).toBe(302);
    const page = new URL(auth.redirectTo);
    expect(page.origin + page.pathname).toBe("https://hasanjaffal.com/MMS/connect/");
    const reqId = page.searchParams.get("req");

    const intruder = await call(handler, req("POST", "/authorize/complete", { headers: { origin: "https://hasanjaffal.com" }, body: { req: reqId, idToken: "someone-else" } }));
    expect(intruder.statusCode).toBe(403);
    // The request is used up after one try.
    const reused = await call(handler, req("POST", "/authorize/complete", { headers: { origin: "https://hasanjaffal.com" }, body: { req: reqId, idToken: "owner-id-token" } }));
    expect(reused.statusCode).toBe(400);

    const auth2 = await call(handler, req("GET", "/authorize", { query: { response_type: "code", client_id: clientId, redirect_uri: "https://claude.ai/api/mcp/auth_callback", code_challenge: challenge, code_challenge_method: "S256", state: "xyz" } }));
    const reqId2 = new URL(auth2.redirectTo).searchParams.get("req");
    const done = await call(handler, req("POST", "/authorize/complete", { headers: { origin: "https://hasanjaffal.com" }, body: { req: reqId2, idToken: "owner-id-token" } }));
    expect(done.headers["access-control-allow-origin"]).toBe("https://hasanjaffal.com");
    const back = new URL(done.body.redirect);
    expect(back.searchParams.get("state")).toBe("xyz");
    const code = back.searchParams.get("code");

    const bad = await call(handler, req("POST", "/token", { body: { grant_type: "authorization_code", code, client_id: clientId, code_verifier: "wrong", redirect_uri: "https://claude.ai/api/mcp/auth_callback" } }));
    expect(bad.body.error).toBe("invalid_grant");
    const tok = await call(handler, req("POST", "/token", { body: { grant_type: "authorization_code", code, client_id: clientId, code_verifier: verifier, redirect_uri: "https://claude.ai/api/mcp/auth_callback" } }));
    // The wrong verifier did not burn the code.
    expect(tok.body.access_token).toMatch(/^mmsat_/);
    const replay = await call(handler, req("POST", "/token", { body: { grant_type: "authorization_code", code, client_id: clientId, code_verifier: verifier } }));
    expect(replay.body.error).toBe("invalid_grant");

    const init = await call(handler, req("POST", "/mcp", { headers: { authorization: "Bearer " + tok.body.access_token }, body: { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } } } }));
    expect(init.body.result.serverInfo.name).toBe("mms");
    const list = await call(handler, req("POST", "/mcp", { headers: { authorization: "Bearer " + tok.body.access_token }, body: { jsonrpc: "2.0", id: 2, method: "tools/list" } }));
    expect(list.body.result.tools.length).toBeGreaterThan(10);
    const callT = await call(handler, req("POST", "/mcp", { headers: { authorization: "Bearer " + tok.body.access_token }, body: { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "list_goals", arguments: {} } } }));
    expect(callT.body.result.isError).toBe(false);
    const note = await call(handler, req("POST", "/mcp", { headers: { authorization: "Bearer " + tok.body.access_token }, body: { jsonrpc: "2.0", method: "notifications/initialized" } }));
    expect(note.statusCode).toBe(202);

    const ref = await call(handler, req("POST", "/token", { body: "grant_type=refresh_token&client_id=" + clientId + "&refresh_token=" + tok.body.refresh_token }));
    expect(ref.body.access_token).toMatch(/^mmsat_/);
    const ref2 = await call(handler, req("POST", "/token", { body: { grant_type: "refresh_token", client_id: clientId, refresh_token: tok.body.refresh_token } }));
    expect(ref2.body.error).toBe("invalid_grant");
  });

  test("MCP without a token asks for sign-in", async () => {
    const { handler } = setup();
    const r = await call(handler, req("POST", "/mcp", { body: { jsonrpc: "2.0", id: 1, method: "tools/list" } }));
    expect(r.statusCode).toBe(401);
    expect(r.headers["www-authenticate"]).toContain("resource_metadata=");
  });

  test("register refuses non-https redirects", async () => {
    const { handler } = setup();
    const r = await call(handler, req("POST", "/register", { body: { redirect_uris: ["http://evil.example/cb"] } }));
    expect(r.statusCode).toBe(400);
  });
});

describe("agent tokens", () => {
  test("owner creates a scoped agent token; revoking it cuts access", async () => {
    const { handler, repo } = setup();
    const denied = await call(handler, req("POST", "/admin/agents", { headers: { authorization: "Bearer someone" }, body: { name: "email" } }));
    expect(denied.statusCode).toBe(403);
    const created = await call(handler, req("POST", "/admin/agents", { headers: { authorization: "Bearer owner-id-token", origin: "https://hasanjaffal.com" }, body: { name: "Email agent", scopes: ["email"] } }));
    expect(created.body.token).toMatch(/^mmsag_/);
    expect(created.body.name).toBe("email-agent");
    const stored = await repo.get("agents", created.body.id);
    expect(stored.tokenHash).toBe(sha256(created.body.token));

    const list = await call(handler, req("POST", "/mcp", { headers: { authorization: "Bearer " + created.body.token }, body: { jsonrpc: "2.0", id: 1, method: "tools/list" } }));
    const names = list.body.result.tools.map((t) => t.name);
    expect(names).toContain("log_conversation");
    expect(names).not.toContain("update_milestone");

    const listed = await call(handler, req("GET", "/admin/agents", { headers: { authorization: "Bearer owner-id-token" } }));
    expect(listed.body.agents[0].tokenHash).toBeUndefined();

    await call(handler, req("POST", "/admin/agents/revoke", { headers: { authorization: "Bearer owner-id-token" }, body: { id: created.body.id } }));
    const after = await call(handler, req("POST", "/mcp", { headers: { authorization: "Bearer " + created.body.token }, body: { jsonrpc: "2.0", id: 1, method: "tools/list" } }));
    expect(after.statusCode).toBe(401);
  });
});

describe("progress export", () => {
  test("renders goals and milestones as markdown tables with a do-not-edit header", () => {
    const md = renderProgress(
      [{ id: "g", code: "G2", title: "Advisory", order: 2 }],
      [{ id: "m", goalId: "g", code: "G2.3", when: "All year", title: "30 conversations | leaders", status: "in progress", counter: { current: 3, target: 30 }, notes: "line1\nline2", updatedAt: "2027-01-10T10:00:00Z", order: 1 }],
      [{ milestoneId: "m", code: "G2.3", field: "counter", from: "2", to: "3", date: "2027-01-10T10:00:00Z", source: "claude-chat" }],
      new Date("2027-01-11T00:00:00Z"));
    expect(md).toMatch(/Do not edit this file/);
    expect(md).toMatch(/\| G2\.3 \| All year \| 30 conversations \\\| leaders \| in progress \| 10% \(3 of 30\) \| 10 Jan 2027 \| line1 line2 \|/);
    expect(md).toMatch(/G2\.3 · counter 2 → 3 · claude-chat/);
  });
});
