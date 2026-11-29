import {
  applyBlockPatch,
  EVICT_KEEP_BLOCKS,
  evictBlockPayloads,
  sanitizeTranscriptBlocks,
  type Block,
  type SessionState,
} from "../../../../shared/messages";
import type { SuperSessionUi } from "../../../../shared/super-agent";
import { setLocale } from "../../i18n";
import type { HostMessageHandler } from "./context";

/**
 * Eviction memo: input blocks array → evicted blocks array.
 *
 * `evictBlockPayloads` is a PURE function of the blocks array and it is
 * idempotent + identity-stable, so the result of one pass can be reused for
 * the same array. WeakMap: the entry dies with the array it describes.
 */
const evictMemo = new WeakMap<readonly Block[], Block[]>();

/** Apply the payload eviction to an incoming state; identity-stable pass. */
function evict(state: SessionState): SessionState {
  const memo = evictMemo.get(state.blocks);
  if (memo !== undefined) {
    return memo === state.blocks ? state : { ...state, blocks: memo };
  }
  const blocks = evictBlockPayloads(state.blocks, EVICT_KEEP_BLOCKS);
  evictMemo.set(state.blocks, blocks);
  return blocks === state.blocks ? state : { ...state, blocks };
}

/**
 * Keep only the transcripts of child sessions that still exist. The board and
 * `state.superSessions` share one source of truth, so a cleaned-up child's
 * transcript must not linger in the webview heap.
 */
function pruneSuperTranscripts(
  transcripts: Record<string, Block[]>,
  sessions: SuperSessionUi[] | undefined,
): Record<string, Block[]> {
  if (!sessions || sessions.length === 0) {
    return Object.keys(transcripts).length === 0 ? transcripts : {};
  }
  const keep = new Set(sessions.map((s) => s.id));
  let changed = false;
  const next: Record<string, Block[]> = {};
  for (const [id, blocks] of Object.entries(transcripts)) {
    if (keep.has(id)) next[id] = blocks;
    else changed = true;
  }
  return changed ? next : transcripts;
}

/**
 * Session/transcript domain: `snapshot` + `blockPatch`. Both own the same
 * pending-switch confirmation logic, so it stays here (previously inline in
 * `applyHostMessage`); order and side effects are unchanged.
 */
export const handleSessionMessage: HostMessageHandler = (ctx, msg) => {
  if (msg.type === "snapshot") {
    setLocale(msg.locale);
    // Same normalization as the superTranscript path: old-wire snapshots can
    // carry blocks missing required fields (e.g. a text block with no
    // `text`), which makes BlockView's `block.text.trim()` throw at render
    // time and bubbles up to the page-level boundary. Valid arrays keep
    // their identity, so memoized selectors are unaffected.
    const state = evict({ ...msg.state, blocks: sanitizeTranscriptBlocks(msg.state.blocks) });
    const superTranscripts = pruneSuperTranscripts(ctx.get().superTranscripts, state.superSessions);
    // A pending switch is cleared as soon as the host confirms the value.
    const pending = ctx.get().pending;
    if (pending) {
      const confirmed =
        (pending.kind === "profile" &&
          state.auth.profiles.find((p) => p.name === pending.target)?.active) ||
        (pending.kind === "model" && state.currentModelId === pending.target) ||
        (pending.kind === "mode" && state.modes?.currentModeId === pending.target) ||
        (pending.kind === "think" && state.thinkLevel === pending.target);
      if (confirmed) {
        ctx.clearPendingTimer();
        ctx.set({ pending: null, state, superTranscripts });
        return true;
      }
    }
    ctx.set({ state, superTranscripts });
    return true;
  }
  if (msg.type === "blockPatch") {
    // P-1 incremental snapshot: merge the tail onto the anchored state, then
    // apply the piggybacked non-block metadata. An unanchorable patch (webview
    // booted without a snapshot, missed patch, out-of-bounds tail) triggers a
    // throttled full re-sync.
    const current = ctx.get().state;
    const patched = applyBlockPatch(current, msg);
    if (!patched) {
      ctx.requestResync();
      return true;
    }
    const blocks = sanitizeTranscriptBlocks(patched);
    const state: SessionState = evict({ ...msg.tail, blocks });
    const superTranscripts = pruneSuperTranscripts(ctx.get().superTranscripts, state.superSessions);
    const pending = ctx.get().pending;
    if (pending) {
      const confirmed =
        (pending.kind === "profile" &&
          state.auth.profiles.find((p) => p.name === pending.target)?.active) ||
        (pending.kind === "model" && state.currentModelId === pending.target) ||
        (pending.kind === "mode" && state.modes?.currentModeId === pending.target) ||
        (pending.kind === "think" && state.thinkLevel === pending.target);
      if (confirmed) {
        ctx.clearPendingTimer();
        ctx.set({ pending: null, state, superTranscripts });
        return true;
      }
    }
    ctx.set({ state, superTranscripts });
    return true;
  }
  return false;
};
