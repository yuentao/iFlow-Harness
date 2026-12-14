#!/usr/bin/env node
/**
 * Minimal mock ACP agent for integration tests: speaks NDJSON JSON-RPC on
 * stdio, answers initialize/session/new, streams a scripted set of
 * session/update events on prompt, and issues a server→client
 * session/request_permission call. Also supports scripted failure injection
 * via ACP_MOCK_MODE env ("timeout_prompt" never answers a prompt;
 * "hang_initialize" never answers initialize; "error_initialize" answers
 * initialize with a JSON-RPC error while staying alive; "sandbox_escape"
 * makes the "agent" ask the client to fs/write_text_file a path outside the
 * session dir, so tests can verify boundary rejection).
 *
 * Optional environment dump: with ACP_MOCK_ENV_DUMP pointing at a file, the
 * agent writes its own process.env there before reading any stdin — that lets
 * a test assert exactly what spawn env the host handed the CLI (e.g. the
 * main-session-only IFLOW_SUPER_TOOL gate). Best effort only.
 *
 * Optional argv dump: with ACP_MOCK_ARGV_DUMP pointing at a file, the agent
 * writes `process.argv.slice(2)` there (same moment) — the same trick for spawn
 * ARGS, used to assert the main-session-only `--allowed-mcp-server-names` scope.
 */
import { appendFileSync, writeFileSync } from "node:fs";

const envDumpPath = process.env.ACP_MOCK_ENV_DUMP;
if (envDumpPath) {
  try {
    writeFileSync(envDumpPath, JSON.stringify(process.env));
  } catch {
    // Diagnostics convenience; never fail the mock agent over it.
  }
}

/** Session request dump (JSONL): lets tests assert exactly what `session/new`
 * / `session/load` params the client sent (e.g. settings.add_dirs for the
 * multi-repo root subset). Append-only so a test can observe both calls. */
const sessionDumpPath = process.env.ACP_MOCK_SESSION_DUMP;
function dumpSession(method, params) {
  if (!sessionDumpPath) return;
  try {
    appendFileSync(sessionDumpPath, `${JSON.stringify({ method, params })}\n`);
  } catch {
    // Same: diagnostics only.
  }
}

const argvDumpPath = process.env.ACP_MOCK_ARGV_DUMP;
if (argvDumpPath) {
  try {
    writeFileSync(argvDumpPath, JSON.stringify(process.argv.slice(2)));
  } catch {
    // Same: diagnostics only.
  }
}

/** Auth / model request dump (JSONL): lets tests assert exactly which
 * credentials and model the host pushed to the child CLI. Append-only so both
 * `authenticate` and `session/set_model` can be observed. */
const authDumpPath = process.env.ACP_MOCK_AUTH_DUMP;
function dumpAuth(method, params) {
  if (!authDumpPath) return;
  try {
    appendFileSync(authDumpPath, `${JSON.stringify({ method, params })}\n`);
  } catch {
    // Same: diagnostics only.
  }
}

let buffer = "";
const pendingEscapeReplies = []; // resolvers for sandbox_escape write replies
const escapeReplies = []; // collected client replies (asserted by the test)

function send(message) {
  process.stdout.write(JSON.stringify(message) + "\n");
}

async function handle(msg) {
  const isResponse = msg.id !== undefined && msg.method === undefined;
  if (isResponse) {
    // The client's reply to our fs/write_text_file probe (id "fs-escape-1").
    if (msg.id === "fs-escape-1") pendingEscapeReplies.shift()?.(msg);
    return; // client's reply to our server→client request
  }

  switch (msg.method) {
    case "initialize":
      if (process.env.ACP_MOCK_MODE === "hang_initialize") return; // never respond
      if (process.env.ACP_MOCK_MODE === "error_initialize") {
        // Handshake failure injection: the mock stays ALIVE but answers
        // initialize with a JSON-RPC error. Lets tests verify the client
        // disposes the still-running child after a non-timeout failure
        // (as opposed to hang_initialize, where the child never answers).
        send({ jsonrpc: "2.0", id: msg.id, error: { code: -32000, message: "initialize failed" } });
        return;
      }
      send({
        jsonrpc: "2.0",
        id: msg.id,
        result: {
          protocolVersion: 1,
          agentCapabilities: { loadSession: true, promptCapabilities: { image: true, audio: false } },
          authMethods: [{ id: "mock", name: "Mock Login", description: null }],
          agentInfo: { name: "mock-agent", title: "Mock Agent" },
        },
      });
      break;

    case "session/new":
      dumpSession("session/new", msg.params);
      send({
        jsonrpc: "2.0",
        id: msg.id,
        result: {
          sessionId: "mock-session-1",
          modes: {
            currentModeId: "default",
            availableModes: [
              { id: "default", name: "Default" },
              { id: "yolo", name: "YOLO" },
            ],
          },
        },
      });
      break;

    case "authenticate":
      dumpAuth("authenticate", msg.params);
      send({ jsonrpc: "2.0", id: msg.id, result: {} });
      break;

    case "session/set_model":
      dumpAuth("session/set_model", msg.params);
      send({
        jsonrpc: "2.0",
        id: msg.id,
        result: { success: true, currentModelId: msg.params?.modelId },
      });
      break;

    case "session/load":
      dumpSession("session/load", msg.params);
      send({
        jsonrpc: "2.0",
        id: msg.id,
        result: { sessionId: msg.params?.sessionId ?? "mock-session-1" },
      });
      break;

    case "session/set_tokens_limit": {
      // 方案D: echo the pushed window so the wire round-trip is assertable.
      send({
        jsonrpc: "2.0",
        id: msg.id,
        result: { success: true, tokensLimit: msg.params?.tokensLimit },
      });
      break;
    }

    case "session/set_think": {
      const enabled = Boolean(msg.params?.thinkEnabled);
      const config = msg.params?.thinkConfig ?? "think";
      send({
        jsonrpc: "2.0",
        id: msg.id,
        result: {
          success: true,
          currentThinkEnabled: enabled,
          currentThinkConfig: config,
        },
      });
      break;
    }

    case "session/prompt": {
      if (process.env.ACP_MOCK_MODE === "timeout_prompt") return; // never respond
      const sessionId = msg.params.sessionId;

      let escapeNote = null;
      if (process.env.ACP_MOCK_MODE === "sandbox_escape") {
        // A1 guardrail probe: the agent asks the client to write outside the
        // session dir. The client must reply with an error, not touch disk.
        const escape = await new Promise((resolve) => {
          pendingEscapeReplies.push(resolve);
          send({
            jsonrpc: "2.0",
            id: "fs-escape-1",
            method: "fs/write_text_file",
            params: { sessionId, path: "../../escape.txt", content: "pwned" },
          });
        });
        escapeReplies.push(escape);
        escapeNote = escape.error
          ? `sandbox-blocked:${escape.error.message}`
          : `sandbox-allowed:${JSON.stringify(escape.result)}`;
      }
      const updates = [
        { sessionUpdate: "agent_thought_chunk", content: { type: "text", text: "thinking..." } },
        {
          sessionUpdate: "tool_call",
          toolCallId: "tool-1",
          toolName: "read_file",
          title: "Reading a.ts",
          kind: "read",
          status: "pending",
          locations: [{ path: "a.ts", line: 1 }],
        },
        {
          sessionUpdate: "tool_call_update",
          toolCallId: "tool-1",
          status: "completed",
          args: { absolute_path: "/repo/a.ts" },
          content: [{ type: "content", content: { type: "text", text: "file body" } }],
        },
        { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Hello " } },
        { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "world" } },
        { sessionUpdate: "plan", entries: [{ content: "step 1", status: "completed" }] },
        ...(escapeNote ? [{ sessionUpdate: "agent_message_chunk", content: { type: "text", text: escapeNote } }] : []),
      ];
      for (const update of updates) {
        send({ jsonrpc: "2.0", method: "session/update", params: { sessionId, update } });
      }
      // Exercise the server→client request path (permission approval).
      send({
        jsonrpc: "2.0",
        id: "srv-req-1",
        method: "session/request_permission",
        params: {
          sessionId,
          toolCall: { toolCallId: "tool-1", toolName: "run_shell_command" },
          options: [
            { optionId: "allow", name: "Allow", kind: "allow_once" },
            { optionId: "reject", name: "Reject", kind: "reject_once" },
          ],
        },
      });
      // ACP_MOCK_USAGE: emulate the acp-usage-report Mod's authoritative
      // occupancy report on PromptResponse (iFlow extension point).
      // ACP_MOCK_USAGE_DETAIL adds the widened breakdown the Mod can carry
      // ({"cachedReadTokens":…,"completionTokens":…}).
      send({
        jsonrpc: "2.0",
        id: msg.id,
        result: {
          stopReason: "end_turn",
          ...(process.env.ACP_MOCK_USAGE
            ? {
                usage: {
                  lastRequestInputTokens: Number(process.env.ACP_MOCK_USAGE),
                  ...(process.env.ACP_MOCK_USAGE_DETAIL ? JSON.parse(process.env.ACP_MOCK_USAGE_DETAIL) : {}),
                },
              }
            : {}),
        },
      });
      break;
    }

    case "fs/read_text_file": {
      const { path: p, content } = msg.params;
      send({
        jsonrpc: "2.0",
        id: msg.id,
        result: { content: process.env.ACP_MOCK_MODE === "sandbox_escape" ? (p ? `resolved:${p}` : content) : `mock read of ${p}` },
      });
      break;
    }

    case "fs/write_text_file": {
      // The mock never touches disk: it only acks. Boundary rejection is the
      // client's job, so a `sandbox_escape` probe that reaches this handler
      // still gets a plain result (the client rejects before calling us).
      send({ jsonrpc: "2.0", id: msg.id, result: {} });
      break;
    }

    case "_iflow/mcp/status": {
      // mcp-status-refactor Mod extension point. ACP_MOCK_MCP_STATUS=off
      // simulates a bundle WITHOUT the Mod (methodNotFound error → the client
      // throws → the panel degrades to no indicator); =disabled simulates the
      // env opt-out answer {available:false}; default = a full report.
      const mode = process.env.ACP_MOCK_MCP_STATUS;
      if (mode === "off") {
        send({ jsonrpc: "2.0", id: msg.id, error: { code: -32601, message: `Method not supported: ${msg.method}` } });
        return;
      }
      if (mode === "disabled") {
        send({ jsonrpc: "2.0", id: msg.id, result: { available: false, reason: "disabled", servers: {} } });
        return;
      }
      send({
        jsonrpc: "2.0",
        id: msg.id,
        result: {
          available: true,
          discoveryState: "completed",
          servers: {
            share: {
              status: "connected",
              toolCount: 1,
              promptCount: 1,
              tools: [{ name: "share_echo", description: "Echo it", schema: { type: "object", properties: { msg: { type: "string" } } } }],
              prompts: [{ name: "help", description: "Usage" }],
            },
            broken: {
              status: "disconnected",
              toolCount: 0,
              promptCount: 0,
              tools: [],
              prompts: [],
              error: "spawn ENOENT: binary missing",
              errorKind: "spawn_failed",
            },
          },
        },
      });
      break;
    }

    case "_iflow/peer/deliver": {
      // peer-delivery Mod extension point. ACP_MOCK_PEER_DELIVERY=off simulates
      // a bundle WITHOUT the Mod (-32601 → the client must degrade to
      // {accepted:false,reason:"unsupported"} without throwing); =disabled
      // simulates the env opt-out answer; default = queued successfully.
      const mode = process.env.ACP_MOCK_PEER_DELIVERY;
      if (mode === "off") {
        send({ jsonrpc: "2.0", id: msg.id, error: { code: -32601, message: `Method not supported: ${msg.method}` } });
        return;
      }
      const { sessionId, envelope } = msg.params || {};
      if (mode === "disabled" || typeof sessionId !== "string" || !envelope || typeof envelope.body !== "string") {
        send({ jsonrpc: "2.0", id: msg.id, result: { accepted: false, reason: "disabled" } });
        return;
      }
      const seen = (globalThis.__mockPeerSeen ??= new Map());
      const ids = seen.get(sessionId) || new Set();
      if (ids.has(envelope.messageId)) {
        send({ jsonrpc: "2.0", id: msg.id, result: { accepted: false, reason: "duplicate" } });
        return;
      }
      ids.add(envelope.messageId);
      seen.set(sessionId, ids);
      (globalThis.__mockPeerDeliveries ??= []).push({ sessionId, envelope });
      send({ jsonrpc: "2.0", id: msg.id, result: { accepted: true } });
      break;
    }

    case "session/cancel":
      send({
        jsonrpc: "2.0",
        method: "session/update",
        params: { sessionId: msg.params.sessionId, update: { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "[cancelled]" } } },
      });
      break;

    default:
      if (msg.id !== undefined) {
        send({ jsonrpc: "2.0", id: msg.id, error: { code: -32601, message: `Method not supported: ${msg.method}` } });
      }
  }
}

process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let idx;
  while ((idx = buffer.indexOf("\n")) >= 0) {
    const line = buffer.slice(0, idx).trim();
    buffer = buffer.slice(idx + 1);
    if (line) {
      try {
        handle(JSON.parse(line));
      } catch (error) {
        process.stderr.write(`[mock-agent] bad line: ${error.message}\n`);
      }
    }
  }
});
process.stdin.on("end", () => process.exit(0));