// The "mms" HTTPS function: MCP endpoint for Claude and agents, OAuth 2.1 for
// claude.ai connectors, and owner-only admin endpoints used by the MMS page.
//
// Routes (relative to the function's run.app URL):
//   GET  /.well-known/oauth-protected-resource[/mcp]   resource metadata (RFC 9728)
//   GET  /.well-known/oauth-authorization-server       server metadata (RFC 8414)
//   POST /register                                     dynamic client registration (RFC 7591)
//   GET  /authorize                                    sends the browser to hasanjaffal.com/MMS/connect/
//   POST /authorize/complete                           the connect page sends the owner's ID token
//   POST /token                                        authorization_code (PKCE S256) and refresh_token
//   POST /mcp                                          MCP (JSON-RPC) with a Bearer token
//   GET|POST /admin/agents, /admin/sessions            owner-only, with a Firebase ID token

const crypto = require("crypto");
const { handleRpc } = require("./mcp");
const { newId } = require("./repo");

const SITE_ORIGINS = ["https://hasanjaffal.com", "https://www.hasanjaffal.com", "http://localhost:4000", "http://127.0.0.1:4000"];
const CONNECT_PAGE = "https://hasanjaffal.com/MMS/connect/";
const ACCESS_TTL = 3600;
const REFRESH_TTL = 30 * 24 * 3600;
const CODE_TTL = 300;
const REQUEST_TTL = 600;

const sha256 = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");
const b64url = (buf) => buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const randomToken = (prefix) => prefix + b64url(crypto.randomBytes(32));

function pkceMatches(verifier, challenge) {
  if (!verifier || !challenge) return false;
  return b64url(crypto.createHash("sha256").update(verifier).digest()) === challenge;
}

function baseUrl(req) {
  const host = (req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
  return "https://" + host;
}

function cors(req, res) {
  const origin = req.headers.origin;
  if (origin && SITE_ORIGINS.includes(origin)) {
    res.set("Access-Control-Allow-Origin", origin);
    res.set("Vary", "Origin");
    res.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
    res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  }
}

function openCors(res) {
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Headers", "Authorization, Content-Type, Mcp-Protocol-Version, Mcp-Session-Id");
  res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.set("Access-Control-Expose-Headers", "WWW-Authenticate");
}

function body(req) {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) return req.body;
  const raw = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : typeof req.body === "string" ? req.body : (req.rawBody ? req.rawBody.toString("utf8") : "");
  if (!raw) return {};
  try { return JSON.parse(raw); } catch (e) { /* form */ }
  return Object.fromEntries(new URLSearchParams(raw));
}

function oauthError(res, status, error, description) {
  res.status(status).json({ error, error_description: description });
}

function isAllowedRedirect(uri) {
  try {
    const u = new URL(uri);
    if (u.protocol === "https:") return true;
    return u.protocol === "http:" && (u.hostname === "localhost" || u.hostname === "127.0.0.1");
  } catch (e) {
    return false;
  }
}

function createHandler(deps) {
  const { repo, top, verifyOwnerIdToken } = deps;
  const now = () => (deps.now ? deps.now() : Date.now());

  async function resolveBearer(req) {
    const h = req.headers.authorization || "";
    if (!h.startsWith("Bearer ")) return null;
    const token = h.slice(7).trim();
    const hash = sha256(token);
    if (token.startsWith("mmsat_")) {
      const t = await top.get("mms_oauth_tokens", hash);
      if (!t || t.kind !== "access" || t.revoked || t.expiresAt < now()) return null;
      const source = /claude code/i.test(t.client_name || "") ? "claude-code" : "claude-chat";
      return { source, scopes: ["all"], via: "oauth", client: t.client_name || t.client_id };
    }
    if (token.startsWith("mmsag_")) {
      const found = await repo.findBy("agents", "tokenHash", hash);
      const a = found.find((x) => !x.revoked);
      if (!a) return null;
      repo.update("agents", a.id, { lastUsedAt: new Date(now()).toISOString() }).catch(() => {});
      return { source: "agent:" + a.name, scopes: a.scopes && a.scopes.length ? a.scopes : ["email"], via: "agent", agentId: a.id };
    }
    return null;
  }

  async function issueTokens(client) {
    const access = randomToken("mmsat_");
    const refresh = randomToken("mmsrt_");
    const t = now();
    const base = { client_id: client.id, client_name: client.client_name || "", revoked: false, createdAt: new Date(t).toISOString() };
    await top.set("mms_oauth_tokens", sha256(access), { ...base, kind: "access", expiresAt: t + ACCESS_TTL * 1000 });
    await top.set("mms_oauth_tokens", sha256(refresh), { ...base, kind: "refresh", expiresAt: t + REFRESH_TTL * 1000 });
    return { access_token: access, token_type: "Bearer", expires_in: ACCESS_TTL, refresh_token: refresh, scope: "mms" };
  }

  async function ownerFromRequest(req) {
    const h = req.headers.authorization || "";
    if (!h.startsWith("Bearer ")) {
      const e = new Error("Missing token");
      e.statusCode = 401;
      throw e;
    }
    return verifyOwnerIdToken(h.slice(7));
  }

  return async function handler(req, res) {
    const path = (req.path || new URL(req.url, "http://x").pathname).replace(/\/+$/, "") || "/";
    const base = baseUrl(req);

    // ---- metadata and MCP: any origin (claude.ai, Claude Code, agents) ----
    if (path.startsWith("/.well-known/") || path === "/mcp" || path === "/register" || path === "/token") {
      openCors(res);
      if (req.method === "OPTIONS") return res.status(204).send("");
    }

    if (path === "/.well-known/oauth-protected-resource" || path === "/.well-known/oauth-protected-resource/mcp") {
      return res.json({ resource: base + "/mcp", authorization_servers: [base], scopes_supported: ["mms"], bearer_methods_supported: ["header"], resource_name: "MMS" });
    }
    if (path === "/.well-known/oauth-authorization-server" || path === "/.well-known/openid-configuration") {
      return res.json({
        issuer: base, authorization_endpoint: base + "/authorize", token_endpoint: base + "/token", registration_endpoint: base + "/register",
        response_types_supported: ["code"], grant_types_supported: ["authorization_code", "refresh_token"],
        code_challenge_methods_supported: ["S256"], token_endpoint_auth_methods_supported: ["none", "client_secret_post"], scopes_supported: ["mms"],
      });
    }

    if (path === "/register" && req.method === "POST") {
      const b = body(req);
      const uris = Array.isArray(b.redirect_uris) ? b.redirect_uris : [];
      if (!uris.length || !uris.every(isAllowedRedirect)) return oauthError(res, 400, "invalid_redirect_uri", "redirect_uris must be https (or http on localhost)");
      const id = "mmsc_" + newId();
      const client = { client_name: String(b.client_name || "MCP client").slice(0, 100), redirect_uris: uris, createdAt: new Date(now()).toISOString() };
      await top.set("mms_oauth_clients", id, client);
      return res.status(201).json({ client_id: id, client_id_issued_at: Math.floor(now() / 1000), ...client, token_endpoint_auth_method: "none", grant_types: ["authorization_code", "refresh_token"], response_types: ["code"] });
    }

    if (path === "/authorize" && req.method === "GET") {
      const q = req.query || {};
      const client = q.client_id ? await top.get("mms_oauth_clients", String(q.client_id)) : null;
      if (!client) return res.status(400).send("Unknown client. Add the connector again.");
      if (!client.redirect_uris.includes(q.redirect_uri)) return res.status(400).send("This redirect address is not registered for the client.");
      const back = new URL(q.redirect_uri);
      if (q.state) back.searchParams.set("state", q.state);
      if (q.response_type !== "code") { back.searchParams.set("error", "unsupported_response_type"); return res.redirect(302, back.toString()); }
      if (!q.code_challenge || q.code_challenge_method !== "S256") { back.searchParams.set("error", "invalid_request"); back.searchParams.set("error_description", "PKCE S256 is required"); return res.redirect(302, back.toString()); }
      const reqId = newId() + newId();
      await top.set("mms_oauth_requests", reqId, { client_id: String(q.client_id), client_name: client.client_name, redirect_uri: q.redirect_uri, code_challenge: q.code_challenge, state: q.state || "", expiresAt: now() + REQUEST_TTL * 1000, used: false });
      const page = new URL(CONNECT_PAGE);
      page.searchParams.set("req", reqId);
      page.searchParams.set("server", base);
      page.searchParams.set("client", client.client_name);
      return res.redirect(302, page.toString());
    }

    if (path === "/authorize/complete") {
      cors(req, res);
      if (req.method === "OPTIONS") return res.status(204).send("");
      if (req.method !== "POST") return res.status(405).send("");
      const b = body(req);
      const r = b.req ? await top.get("mms_oauth_requests", String(b.req)) : null;
      if (!r || r.used || r.expiresAt < now()) return res.status(400).json({ error: "This sign-in request has expired. Start the connection again from Claude." });
      await top.update("mms_oauth_requests", String(b.req), { used: true });
      const back = new URL(r.redirect_uri);
      if (r.state) back.searchParams.set("state", r.state);
      if (b.approve === false || b.approve === "false") {
        back.searchParams.set("error", "access_denied");
        return res.json({ redirect: back.toString() });
      }
      try {
        await verifyOwnerIdToken(b.idToken);
      } catch (err) {
        return res.status(err.statusCode || 401).json({ error: "Only the MMS owner can connect." });
      }
      const code = randomToken("mmscode_");
      await top.set("mms_oauth_codes", sha256(code), { client_id: r.client_id, redirect_uri: r.redirect_uri, code_challenge: r.code_challenge, expiresAt: now() + CODE_TTL * 1000, used: false });
      back.searchParams.set("code", code);
      return res.json({ redirect: back.toString() });
    }

    if (path === "/token" && req.method === "POST") {
      const b = body(req);
      const client = b.client_id ? await top.get("mms_oauth_clients", String(b.client_id)) : null;
      if (!client) return oauthError(res, 401, "invalid_client", "Unknown client");
      client.id = String(b.client_id);
      if (b.grant_type === "authorization_code") {
        const key = sha256(b.code || "");
        const c = await top.get("mms_oauth_codes", key);
        if (!c || c.used || c.expiresAt < now() || c.client_id !== client.id) return oauthError(res, 400, "invalid_grant", "Code is invalid or expired");
        if (b.redirect_uri && b.redirect_uri !== c.redirect_uri) return oauthError(res, 400, "invalid_grant", "redirect_uri does not match");
        if (!pkceMatches(b.code_verifier, c.code_challenge)) return oauthError(res, 400, "invalid_grant", "PKCE check failed");
        await top.update("mms_oauth_codes", key, { used: true });
        return res.json(await issueTokens(client));
      }
      if (b.grant_type === "refresh_token") {
        const key = sha256(b.refresh_token || "");
        const t = await top.get("mms_oauth_tokens", key);
        if (!t || t.kind !== "refresh" || t.revoked || t.expiresAt < now() || t.client_id !== client.id) return oauthError(res, 400, "invalid_grant", "Refresh token is invalid or expired");
        await top.update("mms_oauth_tokens", key, { revoked: true });
        return res.json(await issueTokens(client));
      }
      return oauthError(res, 400, "unsupported_grant_type", "Use authorization_code or refresh_token");
    }

    if (path === "/mcp" || path === "/") {
      if (path === "/" && req.method === "GET") return res.type("text/plain").send("MMS MCP server. Connect Claude to " + base + "/mcp");
      if (path === "/mcp") openCors(res);
      if (req.method !== "POST") return res.status(405).set("Allow", "POST").json({ error: "Use POST" });
      const ctx = await resolveBearer(req);
      if (!ctx) {
        res.set("WWW-Authenticate", `Bearer resource_metadata="${base}/.well-known/oauth-protected-resource"`);
        return res.status(401).json({ error: "invalid_token", error_description: "Sign in to MMS to use this connector" });
      }
      const out = await handleRpc(body(req), repo, ctx);
      if (!out.body) return res.status(202).send("");
      return res.status(out.status).json(out.body);
    }

    // ---- owner-only admin, called by the MMS page ----
    if (path.startsWith("/admin/")) {
      cors(req, res);
      if (req.method === "OPTIONS") return res.status(204).send("");
      try {
        await ownerFromRequest(req);
      } catch (err) {
        return res.status(err.statusCode || 401).json({ error: err.message || "Unauthorized" });
      }
      const b = req.method === "POST" ? body(req) : {};
      if (path === "/admin/agents" && req.method === "GET") {
        const agents = (await repo.list("agents")).map(({ tokenHash, ...a }) => a);
        return res.json({ agents });
      }
      if (path === "/admin/agents" && req.method === "POST") {
        const name = String(b.name || "").trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "");
        if (!name) return res.status(400).json({ error: "name is required" });
        const scopes = Array.isArray(b.scopes) ? b.scopes.filter((s) => ["all", "email", "health"].includes(s)) : ["email"];
        if (!scopes.length) return res.status(400).json({ error: "scopes must be all, email or health" });
        const token = randomToken("mmsag_");
        const id = newId();
        await repo.set("agents", id, { name, scopes, tokenHash: sha256(token), createdAt: new Date(now()).toISOString(), lastUsedAt: "", revoked: false });
        return res.json({ id, name, scopes, token, note: "Copy this token now. It is shown only once." });
      }
      if (path === "/admin/agents/revoke" && req.method === "POST") {
        const a = b.id ? await repo.get("agents", String(b.id)) : null;
        if (!a) return res.status(404).json({ error: "No such agent" });
        await repo.update("agents", a.id, { revoked: true, revokedAt: new Date(now()).toISOString() });
        return res.json({ ok: true });
      }
      if (path === "/admin/sessions" && req.method === "GET") {
        const tokens = (await top.list("mms_oauth_tokens")).filter((t) => t.kind === "refresh" && !t.revoked && t.expiresAt > now());
        return res.json({ sessions: tokens.map((t) => ({ client: t.client_name || t.client_id, createdAt: t.createdAt, expiresAt: new Date(t.expiresAt).toISOString() })) });
      }
      if (path === "/admin/sessions/revoke" && req.method === "POST") {
        const tokens = (await top.list("mms_oauth_tokens")).filter((t) => !t.revoked);
        for (const t of tokens) await top.update("mms_oauth_tokens", t.id, { revoked: true });
        return res.json({ ok: true, revoked: tokens.length });
      }
      return res.status(404).json({ error: "Not found" });
    }

    return res.status(404).json({ error: "Not found" });
  };
}

module.exports = { createHandler, pkceMatches, sha256, isAllowedRedirect };
