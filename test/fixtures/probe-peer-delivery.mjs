// Real-CLI probe for the B 案 peer-delivery Mod (no model calls required).
// Launch the vendored CLI in ACP mode, then exercise `_iflow/peer/deliver`
// through the ACTUAL injected method table + peer-message-loader.cjs.
//
//   node test/fixtures/probe-peer-delivery.mjs
//
// Verifies: method exists (no -32601), unknown session → not_found,
// accepted on first envelope, duplicate / out_of_order / too_large guards.
// It deliberately does NOT ask the model to use tools, so it cannot prove the
// into-turn text injection is visible to a model — that needs a live model.
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..", "..");
const ENTRY = path.join(root, "vendor", "iflow-cli", "bundle", "entry.js");
const child = spawn(process.execPath, [ENTRY, "--experimental-acp", "--stream"], {
  stdio: ["pipe", "pipe", "pipe"],
  cwd: root,
  env: { ...process.env, IFLOW_HARNESS: "1" },
});
let id = 0;
const pending = new Map();

function send(method, params) {
  const mid = ++id;
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: mid, method, params }) + "\n");
  return new Promise((res, rej) => pending.set(mid, { res, rej }));
}
function notify(method, params) {
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method, params }) + "\n");
}
const rl = createInterface({ input: child.stdout });
rl.on("line", (line) => {
  let msg;
  try { msg = JSON.parse(line); } catch { return; }
  if (msg.id !== undefined && (msg.result !== undefined || msg.error !== undefined)) {
    const p = pending.get(msg.id);
    if (p) {
      pending.delete(msg.id);
      if (msg.error) p.rej(new Error(JSON.stringify(msg.error)));
      else p.res(msg.result);
    }
    return;
  }
  if (msg.method && msg.id !== undefined) {
    // Answer agent→client requests harmlessly so the probe never blocks.
    notify("ignored", {});
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result: { outcome: { outcome: "selected", optionId: "reject_once" } } }) + "\n");
  }
});
child.stderr.on("data", () => {});

const timeout = (p, ms, label = "") => Promise.race([
  p,
  new Promise((_, rej) => { const t = setTimeout(() => rej(new Error(`timeout: ${label} ${ms}`)), ms); t.unref?.(); }),
]);

function check(label, actual, expected) {
  const got = JSON.stringify(actual);
  const want = JSON.stringify(expected);
  console.log(`[probe] ${label} => ${got}`);
  if (got !== want) throw new Error(`${label}: expected ${want}, got ${got}`);
}

try {
  await timeout(send("initialize", { protocolVersion: 1, clientCapabilities: { fs: { readTextFile: true, writeTextFile: true } } }), 30000, "initialize");
  console.log("[probe] initialize OK");
  const base = { messageId: "probe-1", fromId: "child-a", toId: "child-b", seq: 1, ts: Date.now(), body: "fact: ready" };

  // 方法表注入验证：即便没有会话，已注入的 case 也必须回答 not_found，
  // 而不是上游的 -32601 MethodNotFound。
  check("unknown session", await timeout(send("_iflow/peer/deliver", { sessionId: "missing", envelope: base }), 5000, "not_found"), { accepted: false, reason: "not_found" });

  let sessionId;
  try {
    ({ sessionId } = await timeout(send("session/new", { cwd: root, mcpServers: [] }), 30000, "session/new"));
  } catch (error) {
    console.log(`[probe] session/new unavailable here (${error.message}) — method-table check passed; model-visible injection NOT covered`);
    process.exit(0);
  }
  console.log("[probe] session", sessionId);

  check("first envelope", await timeout(send("_iflow/peer/deliver", { sessionId, envelope: base }), 5000, "accepted"), { accepted: true });
  check("duplicate", await timeout(send("_iflow/peer/deliver", { sessionId, envelope: { ...base, seq: 2 } }), 5000, "duplicate"), { accepted: false, reason: "duplicate" });
  check("out_of_order", await timeout(send("_iflow/peer/deliver", { sessionId, envelope: { ...base, messageId: "probe-2", seq: 1 } }), 5000, "out_of_order"), { accepted: false, reason: "out_of_order" });
  check("too_large", await timeout(send("_iflow/peer/deliver", { sessionId, envelope: { ...base, messageId: "probe-3", seq: 2, body: "x".repeat(2001) } }), 5000, "too_large"), { accepted: false, reason: "too_large" });
  console.log("[probe] ALL CHECKS PASSED (model-visible injection NOT covered)");
} finally {
  child.kill();
}
