/**
 * Pure assembly of the two wire messages that project SessionState into the
 * WebView: a full `snapshot` or an incremental `blockPatch`.
 *
 * Extracted from `SessionStore.pushSnapshot()` so the byte-exact payload
 * shape (anchor classification, tail slicing, version-stamp semantics) can be
 * unit-tested without a store, flush timers or a VSCode host. This module must
 * stay free of `vscode` imports and must keep no mutable state.
 */
import type { Block, HostToWebview, SessionState } from "../../shared/messages.js";

/**
 * Explicit inputs needed to build one snapshot message.
 *
 * Every field is supplied by the caller (SessionStore); the builder never
 * imports the store and never reaches into panel internals. The caller stamps
 * `state.blockVersion` with `blockVersion` BEFORE calling, mirroring the
 * original inline assembly where the version was written into state prior to
 * the shallow copies below.
 */
export interface SnapshotBuilderInput {
  /** State to project. Read-only here; shallow-copied into the wire payload. */
  state: SessionState;
  /** Newly stamped version (`blockVersion` after the caller increments it). */
  blockVersion: number;
  /** Array identity the WebView transcript is anchored to (`null` = never). */
  syncedBlocks: Block[] | null;
  /** Transcript length the WebView is anchored to. */
  syncedLen: number;
  /** `blockVersion` the WebView transcript is anchored to. */
  syncedVersion: number;
  /** Lowest mutated block index since the last push (`null` = none reported). */
  mutatedFrom: number | null;
  /** `vscode.env.language`, forwarded with full snapshots for webview i18n. */
  language?: string;
}

/** Wire payload plus the P-1 anchors to adopt AFTER the message is posted. */
export interface SnapshotBuilderResult {
  message: HostToWebview;
  syncedBlocks: Block[] | null;
  syncedLen: number;
  syncedVersion: number;
}

export function buildSnapshotMessage(input: SnapshotBuilderInput): SnapshotBuilderResult {
  const { state, blockVersion, syncedBlocks, syncedLen, syncedVersion, mutatedFrom, language } = input;
  const blocks = state.blocks;
  // Same array identity and monotonic growth — the reducer never removes
  // blocks, and swaps (replaceState/replaceTranscript) change the identity.
  const anchorIntact = syncedBlocks === blocks && blocks.length >= syncedLen;
  // `webviewSynced` compares against the PRE-stamp version; the caller passes
  // the post-stamp `blockVersion`, so subtract one (=== `baseVersion` below).
  const previousVersion = blockVersion - 1;
  const webviewSynced = syncedVersion > 0 && syncedVersion === previousVersion;

  if (anchorIntact && webviewSynced) {
    // Incremental path: re-send the transcript tail [tailStart, end) — from
    // the earliest block mutated since the last push — plus the small
    // non-block metadata. Block objects travel by reference; `postMessage`
    // serializes synchronously before the caller regains control (P-1: the
    // unchanged prefix is never copied, neither host-side nor to the webview).
    // A null `mutatedFrom` with a length drift means an untracked direct
    // mutation of getState().blocks — fall back to the anchored tail block.
    const tailStart = mutatedFrom ?? Math.max(0, syncedLen - 1);
    // Runtime strip: Omit<…> is type-level only, a plain spread would
    // smuggle the whole blocks array back into the patch payload.
    const { blocks: _stripped, ...tail } = state;
    return {
      message: {
        type: "blockPatch",
        baseVersion: previousVersion,
        tailStart,
        blocks: mutatedFrom !== null || blocks.length !== syncedLen ? blocks.slice(tailStart) : [],
        tail,
      },
      syncedBlocks,
      syncedLen: blocks.length,
      syncedVersion: blockVersion,
    };
  }

  // Full path: one state-shell copy; blocks travel by reference — the wire
  // serialization happens inside `postMessage` (synchronous), so no
  // `structuredClone` is needed here (P-1).
  return {
    message: {
      type: "snapshot",
      state: { ...state },
      locale: language,
    },
    syncedBlocks: blocks,
    syncedLen: blocks.length,
    syncedVersion: blockVersion,
  };
}
