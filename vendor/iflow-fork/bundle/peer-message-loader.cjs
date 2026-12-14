'use strict';
/**
 * peer-message-loader.cjs — vendored-time Mod for IN-RUN peer delivery.
 *
 * Loaded lazily inside the CLI process by the `_iflow/peer/deliver` case the
 * vendoring step injects into the ACP method table. The host queues an
 * envelope here (after it has already been persisted in its own mailbox); the
 * next turn's post-tool `l={role:"user",parts:p}` injection appends it as a
 * PLAIN user text block, so tool functionCall/functionResponse pairing stays
 * untouched, promptId is unchanged and the abortSignal is never replaced.
 *
 * HARD RULES:
 *  - NEVER write to stdout. The CLI's stdout is the NDJSON ACP wire; a stray
 *    line corrupts the host protocol. No console.* anywhere in this file.
 *  - Every failure is a silent no-op or a clean negative answer; the host then
 *    keeps the mailbox message for the A 案 startup/retry injection.
 *  - A missing loader is a no-op (the injected call sites use optional
 *    chaining on globalThis.__iflowPeerDeliver).
 */

const PENDING = new Map(); // cli sessionId -> [{messageId,fromId,toId,seq,ts,body}]
const SEEN = new Map(); // cli sessionId -> Set<messageId>
const MAX_PENDING = 16;
const MAX_INJECT_CHARS = 4000;
const MAX_BODY_CHARS = 2000;

function disabled() {
  return process.env.IFLOW_PEER_DELIVERY_DISABLED === '1' || process.env.IFLOW_DISABLE_PEER_DELIVERY === '1';
}

function validEnvelope(env) {
  return !!env && typeof env === 'object' &&
    typeof env.messageId === 'string' && env.messageId.length > 0 &&
    typeof env.fromId === 'string' && env.fromId.length > 0 &&
    typeof env.toId === 'string' &&
    Number.isFinite(env.seq) && Number.isFinite(env.ts) &&
    typeof env.body === 'string' && env.body.length > 0;
}

/**
 * Queue one envelope for a live session. `server` is the ACP server instance
 * the injected method case passes in (it owns `sessions`, same as the
 * set_tokens_limit / mcp-status cases).
 */
function deliver(server, params) {
  try {
    if (disabled()) return { accepted: false, reason: 'disabled' };
    const p = params && typeof params === 'object' ? params : {};
    const sessionId = p.sessionId;
    const env = p.envelope;
    if (typeof sessionId !== 'string' || !sessionId) return { accepted: false, reason: 'not_found' };
    const sessions = server && server.sessions;
    if (!sessions || typeof sessions.get !== 'function' || !sessions.get(sessionId)) {
      return { accepted: false, reason: 'not_found' };
    }
    if (!validEnvelope(env)) return { accepted: false, reason: 'not_found' };
    if (env.body.length > MAX_BODY_CHARS) return { accepted: false, reason: 'too_large' };

    let seen = SEEN.get(sessionId);
    if (!seen) {
      seen = new Set();
      SEEN.set(sessionId, seen);
    }
    if (seen.has(env.messageId)) return { accepted: false, reason: 'duplicate' };

    const list = PENDING.get(sessionId) || [];
    const last = list.length ? list[list.length - 1] : null;
    if (last && env.seq <= last.seq) return { accepted: false, reason: 'out_of_order' };
    if (list.length >= MAX_PENDING) return { accepted: false, reason: 'too_large' };

    seen.add(env.messageId);
    list.push({
      messageId: env.messageId,
      fromId: env.fromId,
      toId: env.toId,
      seq: env.seq,
      ts: env.ts,
      body: env.body,
    });
    PENDING.set(sessionId, list);
    return { accepted: true };
  } catch {
    // Never throw into the JSON-RPC layer — the host must see a clean answer.
    return { accepted: false, reason: 'not_found' };
  }
}

/**
 * Append queued envelopes to the NEXT turn's user parts. Only ever pushes
 * plain text blocks; never removes/reorders existing parts (tool results,
 * functionResponse) and never touches the session's promptId/abortSignal.
 * Messages that do not fit the budget stay pending for a later turn.
 */
function take(sessionId, parts) {
  try {
    if (disabled() || typeof sessionId !== 'string' || !Array.isArray(parts)) return;
    const list = PENDING.get(sessionId);
    if (!list || list.length === 0) return;
    let budget = MAX_INJECT_CHARS;
    const blocks = [];
    const taken = new Set();
    for (const env of list) {
      const text = `[peer message from ${env.fromId} seq ${env.seq}]\n${env.body}`;
      if (text.length > budget) break;
      budget -= text.length;
      blocks.push({ type: 'text', text });
      taken.add(env.messageId);
    }
    if (blocks.length === 0) return;
    const rest = list.filter((env) => !taken.has(env.messageId));
    if (rest.length) PENDING.set(sessionId, rest);
    else PENDING.delete(sessionId);
    parts.push(...blocks);
  } catch {
    // silent no-op
  }
}

function status() {
  const out = [];
  try {
    for (const [id, list] of PENDING) out.push({ id, count: list.length });
  } catch (e) {}
  return { available: true, pending: out };
}

// ---------------------------------------------------------------------------
// Vendoring-time injection (scripts/vendor-cli.mjs PATCH_LOADERS):
// Both anchors are unique in the minified `bundle/iflow.js`. Vendoring fails
// HARD if an anchor drifts, a sentinel is already present, or the round-trip
// sentinel/replacement counts are wrong. No console output from this file at
// runtime — stdout is the ACP NDJSON wire.
const PATCHES = Object.freeze([
  {
    id: 'peer-deliver-method',
    anchor: 'default:throw El.methodNotFound(s)}',
    replacement:
      'case"_iflow/peer/deliver":{let o=globalThis.__iflowPeerDeliver;return o||(()=>{try{return globalThis.__iflowPeerDeliver=o=require("./peer-message-loader.cjs")}catch{return null}})(),o?.deliver?.(r,a)||{accepted:!1,reason:"no_loader"}}default:throw El.methodNotFound(s)}',
    sentinel: 'case"_iflow/peer/deliver":{let o=globalThis.__iflowPeerDeliver',
  },
  {
    id: 'peer-deliver-inject',
    anchor: 'l={role:"user",parts:p}',
    replacement:
      'l={role:"user",parts:p},(()=>{try{globalThis.__iflowPeerDeliver?.take?.(this.id,l.parts)}catch{}})()',
    sentinel: 'globalThis.__iflowPeerDeliver?.take?.(this.id,l.parts)',
  },
]);

module.exports = { deliver, take, status, PATCHES };
