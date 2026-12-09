// A small, stateless MCP server (Streamable HTTP transport, JSON responses only).
// It answers initialize, ping, tools/list and tools/call. No sessions, no SSE:
// each POST carries one JSON-RPC message or a batch and gets a JSON answer.

const { allowedTools, callTool, ToolError } = require("./tools");

const PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const SERVER_INFO = { name: "mms", title: "MMS: Me Management System", version: "1.0.0" };
const INSTRUCTIONS = [
  "MMS is Hasan's private system for his 2027 goals, milestones, contacts, organizations, leads and conversations.",
  "Before creating a contact or organization, search first. upsert_contact never merges on a name alone: if it returns possible_duplicate, ask Hasan.",
  "To log a meeting: upsert_contact (and organization), then log_conversation with next steps. Use counts_for only when Hasan says it counts toward a milestone.",
  "Milestones are addressed by code (G1.1 to G6.11). Statuses: not started, in progress, at risk, done, dropped.",
  "Every change is logged and can be undone by Hasan. Nothing can be deleted from here; archive_record hides a record.",
  "Reply to Hasan with what you created or changed and the MMS links the tools return.",
].join("\n");

function rpcError(id, code, message) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

async function handleMessage(msg, repo, ctx) {
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return rpcError(msg && msg.id, -32600, "Invalid request");
  }
  const isNotification = msg.id === undefined || msg.id === null;
  const { method, params = {} } = msg;
  try {
    let result;
    switch (method) {
      case "initialize": {
        const asked = params.protocolVersion;
        result = {
          protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVER_INFO,
          instructions: INSTRUCTIONS,
        };
        break;
      }
      case "ping":
        result = {};
        break;
      case "tools/list":
        result = { tools: allowedTools(ctx.scopes).map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema })) };
        break;
      case "tools/call": {
        const name = params.name;
        try {
          const out = await callTool(repo, ctx, name, params.arguments || {});
          result = { content: [{ type: "text", text: JSON.stringify(out, null, 2) }], structuredContent: out, isError: false };
        } catch (err) {
          if (!(err instanceof ToolError)) console.error("MMS tool error", name, err);
          const text = err instanceof ToolError ? err.message : "The tool failed: " + (err && err.message ? err.message : "unknown error");
          result = { content: [{ type: "text", text }], isError: true };
        }
        break;
      }
      default:
        if (method.startsWith("notifications/")) return null;
        if (isNotification) return null;
        return rpcError(msg.id, -32601, `Method not found: ${method}`);
    }
    return isNotification ? null : { jsonrpc: "2.0", id: msg.id, result };
  } catch (err) {
    console.error("MMS MCP error", err);
    return isNotification ? null : rpcError(msg.id, -32603, "Internal error");
  }
}

/** Handles a parsed POST body. Returns { status, body } (body null means 202 with no content). */
async function handleRpc(body, repo, ctx) {
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.map((m) => handleMessage(m, repo, ctx)))).filter(Boolean);
    return out.length ? { status: 200, body: out } : { status: 202, body: null };
  }
  const out = await handleMessage(body, repo, ctx);
  return out ? { status: 200, body: out } : { status: 202, body: null };
}

module.exports = { handleRpc, handleMessage, PROTOCOL_VERSIONS, SERVER_INFO };
