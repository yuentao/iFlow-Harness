/**
 * Pure session-state reducer, shared by the Extension Host store and unit
 * tests. WebView never runs protocol logic — it only renders snapshots
 * (plan §2.1: state lives in the host, webview is a projection).
 */

import type {
  SessionNotification,
  SessionUpdate,
  SlashCommand,
  StopReason,
  ToolCallStatus,
  ToolKind,
  ToolLocation,
  TurnUsageReport,
  McpToolView,
} from "../src/acp/protocol.js";
import { l10n } from "vscode";
import { countTokens as gptCountTokens } from "gpt-tokenizer";
import { estimateCost } from "./context-window.js";
import { EFFICIENCY_STEADY_PROMPT, EFFICIENCY_STRICT_PROMPT, EFFICIENCY_TURBO_PROMPT } from "../prompts/index.js";
import {
  emptySessionUsage,
  initialSessionState,
  hasAgentAttachmentBlock,
  normalizeUserPromptText,
  withoutPlanModes,
  type Block,
  type InjectedContextItem,
  type PreInjectedContext,
  type PreInjectedContextItem,
  type ModelInfoUi,
  type PendingApprovalUi,
  type PendingProfileSwitchUi,
  type PendingQuestionsUi,
  type PlanEntryUi,
  type QqTaskUi,
  type SessionState,
  type SessionSummaryUi,
  type SessionUsageUi,
  type SubAgentBlock,
  type SuperDelegatedTaskUi,
  type ToolBlock,
  type ToolDiffUi,
  type UsageBreakdownUi,
  type ModelMetadataSource,
} from "./messages.js";
import { classifySuperToolName, resolveSuperToolCallKind } from "./super-tool-call.js";
import { parseSuperDelegationPayload, type SuperDirectiveAction } from "./super-agent.js";

// --- merging helpers -------------------------------------------------------

/**
 * Stable block-id generator (P4): monotonically increasing across sessions
 * and restores, so ids stay unique within any live blocks array. The React
 * key falls back to the index only for legacy data (host backfills those).
 */
let blockSeq = 0n;
export function nextBlockId(): string {
  return `b${(++blockSeq).toString(36)}`;
}

function lastBlock(blocks: Block[]): Block | undefined {
  return blocks[blocks.length - 1];
}

/** Append `text` to the last block when it has the same kind, else push a new
 * block. Returns the index of the mutated/appended block (P-1 change
 * reporting), or undefined when nothing changed (empty text). A streaming
 * append INVALIDATES the target block's token cache (P1): the text grew, so
 * the next turn end re-tokenizes it — once, not per chunk.
 * `system` marks host-classified status text (see TextBlock.system): the flag
 * acts as a merge boundary, so a status line never absorbs the assistant
 * reply that follows it (and normal text never dilutes a status block). */
function appendTextToLast(
  blocks: Block[],
  kind: "text" | "thought" | "user",
  text: string,
  system = false,
  systemKind?: "init-index",
): number | undefined {
  if (!text) return undefined;
  const last = lastBlock(blocks);
  if (
    last &&
    last.kind === kind &&
    (kind !== "text" ||
      last.kind !== "text" ||
      (Boolean(last.system) === system &&
        ("systemKind" in last ? last.systemKind : undefined) === systemKind))
  ) {
    last.text += text;
    // Incremental token accumulation (real-time usage): add the appended
    // chunk's tokens to the block's cache instead of invalidating it, so a
    // streaming block keeps a VALID count at all times and a live usage
    // refresh is a pure O(blocks) sum with zero BPE. Sum-of-chunks differs
    // from whole-text BPE only at token boundaries — acceptable for a usage
    // ESTIMATE (same stance as the SubAgent entry-sum note below), and
    // strictly cheaper than re-scanning the growing block on every throttled
    // refresh. A block without a cache yet (e.g. restored transcript) falls
    // back to one full count of the merged text so the total never
    // under-counts.
    last.tokens =
      last.tokens !== undefined ? last.tokens + estimateTokens(text) : estimateTokens(blockText(last));
    return blocks.length - 1;
  }
  blocks.push({
    kind,
    text,
    id: nextBlockId(),
    tokens: estimateTokens(text),
    ...(system ? { system: true } : {}),
    ...(systemKind ? { systemKind } : {}),
  } as Block);
  return blocks.length - 1;
}

/**
 * CLI compression status lines (probed, CLI 0.5.19 bundle): the compress
 * command streams its progress/failure as plain agent_message_chunks
 * (nls keys compressingHistory / failedToCompress / failedWithError, plus
 * the "Compressing context…" info line). Recognized here so the webview
 * renders them as muted system lines instead of assistant replies carrying
 * copy/regenerate actions. Matched at chunk start — the CLI emits each
 * status line as its own chunk (same behavior the compression JSON blob
 * relies on).
 */
const SYSTEM_STATUS_PREFIXES = [
  "正在压缩",
  "压缩聊天历史失败",
  "Compressing chat history",
  "Compressing context",
  "Failed to compress chat history",
  // CLI 0.5.19 English locale emits a bare "Compressing..." status line
  // (compressCommand.compressing in the vendored bundle) rather than the
  // longer "Compressing context ..." form. Keep the ellipsis in the prefix so
  // ordinary assistant text like "Compressing the file" stays a normal block.
  "Compressing...",
  "Compressing…", // U+2026 single-glyph ellipsis variant
];

function isSystemStatusText(text: string): boolean {
  // Case-insensitive, leading-whitespace tolerant, chunk-start prefix match;
  // the ellipsis is part of each status phrase, so prose that merely begins
  // with "Compressing" is never misclassified.
  const t = text.trimStart().toLowerCase();
  return SYSTEM_STATUS_PREFIXES.some((p) => t.startsWith(p.toLowerCase()));
}

/**
 * `/init` CLI info lines (vendored bundle `initCommand.existingFileFound` /
 * `emptyFileCreated`) that belong to the unified init card, NOT to the
 * assistant reply. The CLI emits them as `ui.addItem({type:"info"})` which the
 * ACP adapter forwards as a plain `agent_message_chunk` — the `type` never
 * reaches the wire, so the only reliable signal is the localized template.
 * `{{contextFileName}}` is AGENTS.md or IFLOW.md. Tagged `systemKind=init-index`
 * so the webview folds them into InitIndexCard instead of an inline note.
 */
const INIT_INFO_LINE =
  /^(?:AGENTS|IFLOW)\.md (?:已存在。正在读取当前内容并分析项目以进行优化。|already exists\. Reading current content and analyzing project to optimize it\.)/i;
const INIT_CREATED_LINE =
  /^(?:已创建空的 (?:AGENTS|IFLOW)\.md。现在正在分析项目以填充内容。|Empty (?:AGENTS|IFLOW)\.md created\. Now analyzing the project to populate it\.)/i;

function isInitInfoText(text: string): boolean {
  const s = text.trimStart();
  return INIT_INFO_LINE.test(s) || INIT_CREATED_LINE.test(s);
}

/** Whether a text block is an init-index status line (host status push or a
 * CLI `/init` info line) — reused when re-deriving `systemKind` on restore. */
export function isInitIndexStatusText(text: string): boolean {
  return isInitInfoText(text) || /^(正在生成项目索引|项目索引(?:完成|生成失败)|已跳过等待，索引将在后台继续完成|索引已在后台完成)/.test(text.trimStart());
}

/**
 * Only the IN-PROGRESS compression status lines ("正在压缩...", "Compressing
 * context…", ...). Failure lines ("压缩聊天历史失败...", "Failed to compress
 * chat history") are deliberately excluded: a failed compression has no
 * completion item, so its status line must survive verbatim. When a completed
 * item arrives, only these in-progress lines are stale and safe to remove.
 */
const COMPRESSION_START_PREFIXES = [
  "正在压缩",
  "Compressing chat history",
  "Compressing context",
  "Compressing...",
  "Compressing…",
];

function isCompressionStartLine(text: string): boolean {
  const t = text.trimStart().toLowerCase();
  return COMPRESSION_START_PREFIXES.some((p) => t.startsWith(p.toLowerCase()));
}

/**
 * Strip in-progress compression status lines from a (system) text block,
 * preserving every other line verbatim — including failure notes and any
 * assistant prose merged into the same block. Returns null when nothing
 * survives (the whole block is stale), otherwise the remaining text.
 * `appendTextToLast` keeps status text in its own block (system is a merge
 * boundary), so the mixed case is rare — but a deletion must never discard
 * unrelated content.
 */
function stripCompressionStartLines(text: string): string | null {
  const remaining = text.split("\n").filter((line) => !isCompressionStartLine(line)).join("\n");
  return remaining.trim() ? remaining : null;
}

/**
 * Legacy backfill matcher: appendApprovalResolution's exact whole-text shape
 * (`*label — resolution*`). Only used for transcripts persisted before the
 * system flag existed — the live path flags notes explicitly at creation, so
 * a false positive here would need an assistant reply that is nothing but
 * one fully-italic line containing " — ".
 */
const LEGACY_RESOLUTION_NOTE = /^\*[^*\n]+ — [^*\n]+\*$/;

/**
 * P-1 follow-up (2026-09): cap a tool block's output at 64K chars. Tool
 * output is the dominant transcript-size driver (shell dumps, file reads),
 * and every downstream O(size) path — snapshot serialization, transcript
 * persistence, token estimation — pays for it on every push. The dropped
 * tail is only recorded as a count; the webview surfaces it.
 * Diff payloads are NOT capped: revert matches the disk content against
 * `diff.newText` verbatim (panel.probeRevertCandidate), truncation there
 * would silently break the revert flow.
 *
 * 3.5 ② (2026-10-19): the store cap is now 8× the webview DISPLAY cap
 * (`MAX_TOOL_OUTPUT_DISPLAY_CHARS`, in shared/messages.ts). The CLI itself
 * does not truncate ACP tool output (bundle probe: no 65536-style cap in
 * the vendored fork; the NDJSON 8MB frame is the only wire bound), so the
 * full text genuinely reaches the host — the display cap only bounds DOM,
 * while copy-full / open-as-file actions recover the rest. Beyond the
 * store cap the tail is still lost (honest `truncatedChars` notice).
 */
export const MAX_TOOL_OUTPUT_STORE_CHARS = 512 * 1024;

/** Char cap for the formatted tool-args display line (audit view, not a
 * transcript copy — the raw args stay out of memory entirely). */
export const MAX_TOOL_INPUT_DISPLAY_CHARS = 4096;
/** Per-string-value cap inside the compact JSON form (a whole-file `content`
 * payload must never reach the webview). */
const MAX_TOOL_INPUT_VALUE_CHARS = 300;

function capToolInput(s: string): string {
  return s.length > MAX_TOOL_INPUT_DISPLAY_CHARS
    ? `${s.slice(0, MAX_TOOL_INPUT_DISPLAY_CHARS)}…`
    : s;
}

/**
 * Recover a rerunnable shell command from a tool block's formatted `input`
 * (the "在终端中打开/重跑" flow). Returns null when there is nothing safe to
 * re-run: empty input, or a command that `capToolInput` truncated — the
 * marker is exactly MAX+1 chars ending in "…" (a genuine command ending in
 * "…" at exactly that length is vanishingly rare, and refusing is the safe
 * direction: re-running half a command can be destructive).
 */
export function extractRerunnableCommand(input: string | null | undefined): string | null {
  if (typeof input !== "string") return null;
  const text = input.trim();
  if (text === "") return null;
  if (text.length === MAX_TOOL_INPUT_DISPLAY_CHARS + 1 && text.endsWith("…")) return null;
  return text;
}

/** Depth-bounded clone with per-string truncation before JSON.stringify. */
function truncateArgValues(value: unknown, depth = 0): unknown {
  if (typeof value === "string") {
    return value.length > MAX_TOOL_INPUT_VALUE_CHARS
      ? `${value.slice(0, MAX_TOOL_INPUT_VALUE_CHARS)}…`
      : value;
  }
  if (depth >= 3 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.slice(0, 20).map((v) => truncateArgValues(v, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value as Record<string, unknown>).slice(0, 30)) {
    out[key] = truncateArgValues(v, depth + 1);
  }
  return out;
}

/**
 * Format a tool's raw invocation args (wire `tool_call_update(in_progress).args`,
 * probed CLI 0.5.19) into a display line so tool cards show WHAT was executed
 * instead of just the tool name. Shell-style args (any object carrying a
 * non-empty string `command` — run_shell_command in both the live wire and the
 * Claude-shape jsonl) render as the bare command line; everything else becomes
 * compact JSON with per-value truncation. Returns null when there is nothing
 * worth showing (no args, empty object, unserializable).
 */
export function formatToolInput(args: unknown): string | null {
  if (args === null || args === undefined) return null;
  if (typeof args === "string") {
    const text = args.trim();
    return text ? capToolInput(text) : null;
  }
  if (typeof args !== "object") return null;
  if (!Array.isArray(args)) {
    const command = (args as { command?: unknown }).command;
    if (typeof command === "string" && command.trim()) return capToolInput(command.trim());
  }
  try {
    const json = JSON.stringify(truncateArgValues(args));
    if (!json || json === "{}" || json === "[]") return null;
    return capToolInput(json);
  } catch {
    return null;
  }
}

/**
 * Delegated tasks of a `super-agent` dispatch call, parsed BY THE HOST.
 *
 * The transcript card must render from THIS structure, not from the lossy
 * `input` display string: `input` truncates every string value at 300 chars
 * and the whole payload at 4096 chars, so a long task brief gets cut in the
 * middle and stops being JSON. The model also sometimes omits `title` (wire
 * evidence: a real call whose args were `{"tasks":[{"task":"…"}]}`) — the
 * dispatcher tolerates that (falls back to the task's first line) while a
 * stricter reader would call the whole delegation unparseable, i.e. a FALSE
 * ALARM about a delegation that really happened.
 *
 * Cost discipline (this is a hot path — every tool frame passes here): the
 * parse runs ONLY for dispatch-class tool names; every other tool frame
 * skips it entirely.
 *
 * @returns the parsed tasks and/or a diagnostic; undefined when this is not a
 * dispatch call, carries no payload yet, or is really an actions payload
 * (never fabricate tasks, never mislabel an actions call as malformed).
 */
interface SuperTaskParse {
  /** Parsed tasks; absent when the payload is unusable (never fabricated). */
  tasks?: SuperDelegatedTaskUi[];
  /** Human-readable diagnostic for malformed payloads / dropped entries. */
  error?: string;
}

/**
 * `tasks` 与 `actions` 同时非空时的诊断（与宿主同口径）。
 *
 * 派发与动作是两条互斥的执行通道：宿主 `parseSuperToolCall` 把它判成
 * `"conflict"` 并按失败返回 —— 整份载荷一条都不执行（只留一条 warning）。
 * 状态层不能把其中的 `tasks` 半边解析成 `superTasks`，否则转录卡会把一次
 * 被宿主拒绝的调用画成「已派发」。这里写入带「参数冲突」字样的诊断，让块在
 * 状态层即可辨认，渲染层据此显示错误态卡片。
 */
const SUPER_TOOL_CONFLICT_ERROR =
  "参数冲突：tasks 与 actions 不能同时传入，请拆成两次调用";

function superTaskParseForTool(
  toolName: string | undefined,
  args: unknown,
): SuperTaskParse | undefined {
  if (classifySuperToolName(toolName ?? "") !== "dispatch") return undefined;
  // Wire evidence: args ride only the in_progress frame; a pending frame has
  // none. Treating "no payload yet" as a format error would stick a bogus
  // diagnostic on the card forever (the merge rule keeps the first non-null
  // error). Honest answer: nothing to parse yet.
  if (args === undefined || args === null) return undefined;
  const resolution = resolveSuperToolCallKind("dispatch", args);
  // The `super-agent` tool schema also accepts `actions`; a pure actions
  // payload goes through the actions lane and is NOT a malformed delegation.
  if (resolution === "actions") return undefined;
  // tasks 与 actions 并存：宿主整份拒绝，状态层绝不能只留下 tasks 半边。
  if (resolution === "conflict") return { error: SUPER_TOOL_CONFLICT_ERROR };
  const parsed = parseSuperDelegationPayload(args);
  if (!parsed.ok) return { error: parsed.reason };
  const tasks: SuperDelegatedTaskUi[] = parsed.tasks.map((task) => ({
    title: task.title,
    task: task.task,
    // Count only: attachment bodies (file contents / inlined base64 images)
    // must never enter the snapshot (pitfall #27 discipline).
    attachmentCount: (task.attachments ?? []).length,
  }));
  if (parsed.issues.length === 0) return { tasks };
  // Mixed payload: keep the valid tasks, but say which entries were dropped —
  // silently losing half the delegation is exactly the failure to avoid.
  return {
    tasks,
    error: `已忽略 ${parsed.issues.length} 个格式错误的任务条目（${parsed.issues[0]}）`,
  };
}

/**
 * Tool-block position index: `toolCallId` → index in the block list.
 *
 * WHY this exists: the lookup used to be a reverse O(n) scan of the WHOLE
 * transcript on every tool frame — create AND update alike. A long session
 * holds thousands of blocks and a streaming shell command pushes dozens of
 * `tool_call_update` frames per second, so the scan was a real per-frame
 * cost of the host. Measured on this machine at 5 001 blocks: the whole
 * `applySessionUpdate` path cost ~29.4µs per tool frame with the scan and
 * ~17.2µs with the index (~1.7x); the bare reverse scan alone was ~11.5µs.
 * The index turns the lookup into O(1).
 *
 * SAFETY — why a module-level cache may live in a pure reducer:
 *  1. A tool block only ever ENTERS a block list through {@link upsertToolBlock}.
 *     The other two producers (the transcript parser and the restored
 *     transcript) build FRESH arrays, and a fresh array has no cache entry,
 *     so it takes the cold-start full scan.
 *  2. The index is therefore always a SUPERSET of the live tool ids: it may
 *     still list a tool block that was truncated away, but it never misses
 *     one. "not in the index" ⇒ "no such tool block in the list" ⇒ append —
 *     the same verdict the old scan reached, in O(1) instead of O(n).
 *  3. Cached POSITIONS are validated against the live list before use
 *     (`blocks[i]` must still be a tool block with that toolCallId), so a
 *     shifted index (mid-insert / truncation) can never resolve to the wrong
 *     block: it degrades to the original full scan, which also rebuilds the
 *     index.
 *
 * The cache is a WeakMap keyed by the block list itself: it dies with the
 * list (no leak), it is invisible to JSON serialization and to reference
 * comparisons, and it never changes the reducer's RESULT — only how fast it
 * gets there. (A pure tail-window scan was considered first: the old code
 * already scanned tail-first, so a bounded window would hit most of the
 * time — but a MISS (the tool block sits deeper than the window, e.g. a
 * tool whose output keeps streaming while other blocks pile up behind it)
 * would still have to fall back to a full scan, and a window WITHOUT that
 * fallback would append a DUPLICATE tool block. The index hits in O(1) in
 * every case and never changes the verdict.)
 */
const toolIndexCache = new WeakMap<Block[], Map<string, number>>();

/**
 * Build (or rebuild) the tool index for `blocks` — one O(n) pass. The LAST
 * occurrence of a toolCallId wins, exactly like the old reverse scan.
 */
function buildToolIndex(blocks: Block[]): Map<string, number> {
  const index = new Map<string, number>();
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i]!;
    if (block.kind === "tool") index.set(block.toolCallId, i);
  }
  toolIndexCache.set(blocks, index);
  return index;
}

/**
 * Index of the tool block for `toolCallId`, or -1 when the list has none.
 * Same verdict as the old reverse scan (last occurrence wins), O(1) when the
 * index is warm.
 */
function findToolBlockIndex(blocks: Block[], toolCallId: string): number {
  const index = toolIndexCache.get(blocks);
  if (index === undefined) {
    // Cold start: this list has no index yet (a fresh array — restored or
    // parsed transcript). One full scan builds it.
    return buildToolIndex(blocks).get(toolCallId) ?? -1;
  }
  const cached = index.get(toolCallId);
  // Absent from the index ⇒ absent from the list (superset invariant above).
  if (cached === undefined) return -1;
  const block = blocks[cached];
  if (block !== undefined && block.kind === "tool" && block.toolCallId === toolCallId) return cached;
  // Stale position (the list was spliced): fall back to the original scan and
  // rebuild the index, so the next lookup is O(1) again.
  return buildToolIndex(blocks).get(toolCallId) ?? -1;
}

/** Record a tool block appended at `index` (keeps the index a superset). */
function recordToolBlock(blocks: Block[], toolCallId: string, index: number): void {
  toolIndexCache.get(blocks)?.set(toolCallId, index);
}

/**
 * A tool-block patch as it arrives on the wire.
 *
 * WHY the fields are optional: ACP's `tool_call_update` carries ONLY the
 * fields that changed — `status` is explicitly optional in the protocol
 * (`ToolCallBase.status?`, src/acp/protocol.ts) and a content-only update
 * (output / diff, no status) is the common case. A patch is therefore a
 * PARTIAL description of the block, never a full replacement: a field the
 * frame did not carry means "unchanged", NOT "reset to the default".
 *
 * The defect this type exists to prevent: the call sites used to turn a
 * missing `status` into `"pending"` (`update.status ?? "pending"`), and the
 * merge spread then overwrote an already-terminal card — a `completed` /
 * `failed` tool was dragged back to 「正在处理」 by a later status-less
 * update, and the turn-end zombie close (`closeOpenToolBlocks`) then
 * stamped it `failed` (user report: the tool card hung at 「正在处理」 and
 * never ended).
 */
type ToolBlockPatch = Omit<ToolBlock, "status" | "toolName" | "title" | "toolKind" | "locations"> & {
  status?: ToolCallStatus;
  toolName?: string;
  title?: string;
  toolKind?: ToolKind;
  locations?: ToolLocation[];
};

/** Upsert the tool block for `patch.toolCallId`. Returns the index of the
 * mutated/appended block (P-1 change reporting). */
function upsertToolBlock(blocks: Block[], patch: ToolBlockPatch): number {
  let output = patch.output || "";
  let truncatedChars: number | undefined;
  if (output.length > MAX_TOOL_OUTPUT_STORE_CHARS) {
    truncatedChars = output.length - MAX_TOOL_OUTPUT_STORE_CHARS;
    output = output.slice(0, MAX_TOOL_OUTPUT_STORE_CHARS);
  }
  const found = findToolBlockIndex(blocks, patch.toolCallId);
  const existing = found >= 0 ? blocks[found] : undefined;
  if (existing !== undefined && existing.kind === "tool") {
    const block = existing;
    const i = found;
    // Long-running shell commands stream their output as
    // tool_call_update(in_progress) frames. A frame that reaches the
    // webview after the terminal update (send ordering across the NDJSON
    // pipe) must neither resurrect the spinner nor replace the final
    // output with its tail slice.
    if (patch.status === "in_progress" && (block.status === "completed" || block.status === "failed")) {
      return i;
    }
    // `patch` carries no `id` key (creation sites below omit it), so the
    // spread keeps the existing block's id stable across updates. A patch
    // bringing a NEW diff means the file was edited again — the stale
    // revert marker no longer applies (C4).
    const merged: ToolBlock = {
      ...block,
      ...patch,
      // The wire only carries the fields that CHANGED — a field the frame
      // did not bring means "unchanged", so the existing value survives.
      // `status` is the load-bearing one: an update WITHOUT status must
      // NOT drag a terminal card (completed / failed) back to 「正在处理」
      // (that is what left the card spinning forever, and what made the
      // turn-end sweep stamp it `failed`).
      status: patch.status ?? block.status,
      // The tool name is the card's IDENTITY — it drives the label, the
      // icon and the turn-end settle classification
      // (`isSuccessSettledTool`). It must never be erased by a frame that
      // simply did not repeat it.
      toolName: patch.toolName || block.toolName,
      // Same discipline for the display fields: absent on the wire ⇒
      // unchanged, not blanked.
      title: patch.title ?? block.title,
      toolKind: patch.toolKind ?? block.toolKind,
      locations: patch.locations ?? block.locations,
      output: output || block.output,
      // An update without fresh output keeps the previous truncation marker.
      truncatedChars: output ? truncatedChars : block.truncatedChars,
      // A new update without a diff must not erase the previous diff.
      diff: patch.diff ?? block.diff,
      // Args ride only the in_progress update; a later update without args
      // must not erase the captured command/params.
      input: patch.input ?? block.input,
      // Same discipline for the parsed delegation structure: the args (and
      // therefore the task list) arrive with the in_progress frame only — a
      // later frame without args must not wipe the card's task list.
      superTasks: patch.superTasks ?? block.superTasks,
      // 同上：解析诊断只在带 args 的帧里产生，后续 completed 帧不能用
      // undefined 把它擦掉（否则用户刚好在卡片上看到原因后又消失）。
      superTasksError: patch.superTasksError ?? block.superTasksError,
      // 动作结果由宿主在 runSuperActions 收尾时按 toolCallId 回填，wire 帧
      // 永远不带它 —— 后续 completed 帧不能用 undefined 把真实结果擦掉。
      superActionResult: patch.superActionResult ?? block.superActionResult,
      // 同上：带标题的结构化动作也是宿主收尾回填，后续帧不得擦掉。
      superActions: patch.superActions ?? block.superActions,
      reverted: patch.diff ? false : block.reverted,
      // P0-2: per-hunk decisions anchor to the diff text they were derived
      // from — a new diff invalidates them exactly like the revert marker.
      hunkDecisions: patch.diff ? undefined : block.hunkDecisions,
      partiallyReverted: patch.diff ? false : block.partiallyReverted,
    };
    // P1: recount only when token-bearing content actually changed — pure
    // status flips (pending → completed) ride the existing cache, keeping
    // the hot tool-update path BPE-free. `tokens` survives the spread above
    // (wire patches never carry it); a real change recounts in place.
    const contentChanged =
      merged.diff?.path !== block.diff?.path ||
      merged.diff?.oldText !== block.diff?.oldText ||
      merged.diff?.newText !== block.diff?.newText ||
      merged.title !== block.title ||
      merged.output !== block.output;
    if (contentChanged) recountBlockTokens(merged);
    blocks[i] = merged;
    return i;
  }
  // A NEW block: the wire may not have carried a status at all (the CLI
  // stamps `tool_call(pending)` when the functionCall streams, but an
  // update for an unknown toolCallId creates the card on its own). A call
  // with no terminal frame yet is pending — the turn-end sweep decides the
  // real outcome later (`closeOpenToolBlocks`).
  blocks.push({
    ...patch,
    status: patch.status ?? "pending",
    toolName: patch.toolName ?? "",
    title: patch.title ?? "",
    toolKind: patch.toolKind ?? "other",
    locations: patch.locations ?? [],
    output,
    truncatedChars,
    id: nextBlockId(),
  });
  recordToolBlock(blocks, patch.toolCallId, blocks.length - 1);
  return blocks.length - 1;
}

// --- SubAgent grouping (iFlow: nested updates carry `agentId`) --------------

/**
 * Where the agentId may live on the wire. CLI 0.5.19 (verified in the bundle):
 * the SubAgent adapter stamps `agentId` directly on the `update` object
 * (`{sessionId:"default-session", update:{sessionUpdate:"tool_call", …,
 * agentId}}`). The notification top-level (documented) and `update._meta`
 * (defensive) positions are kept as fallbacks for other CLI versions.
 */
function extractAgentId(notification: SessionNotification): string | undefined {
  if (notification.agentId) return notification.agentId;
  const update = notification.update as { agentId?: unknown; _meta?: { agentId?: unknown } };
  if (typeof update.agentId === "string" && update.agentId) return update.agentId;
  const meta = update._meta;
  if (meta && typeof meta.agentId === "string" && meta.agentId) return meta.agentId;
  return undefined;
}

/** Index of the SubAgent block bound to `agentId` (P-1: index instead of the
 * block reference so the caller can report the mutation position). */
function findSubAgentIndex(blocks: Block[], agentId: string): number | null {
  for (let i = blocks.length - 1; i >= 0; i--) {
    const block = blocks[i]!;
    if (block.kind === "subagent" && (block.agentId === agentId || block.taskToolCallId === agentId)) return i;
    if (block.kind === "subagent") {
      const nested = findSubAgentIndex(block.entries, agentId);
      if (nested !== null) return i;
    }
  }
  return null;
}

/** Locate a nested card by its real id, returning its owning entries array. */
function findSubAgentRef(blocks: Block[], agentId: string): { block: SubAgentBlock; index: number; owner: Block[] } | null {
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i]!;
    if (block.kind !== "subagent") continue;
    if (block.agentId === agentId || block.taskToolCallId === agentId) return { block, index: i, owner: blocks };
    const nested = findSubAgentRef(block.entries, agentId);
    if (nested) return nested;
  }
  return null;
}

/**
 * Compare the ordinal encoded by a generated block id without converting it
 * to Number. The latter loses ordering once a long-running host crosses the
 * safe-integer boundary, while the base36 representation remains sortable by
 * digit count and lexicographic order.
 */
function compareBlockIds(a: string, b: string): number {
  const aDigits = a.slice(1).replace(/^0+/, "") || "0";
  const bDigits = b.slice(1).replace(/^0+/, "") || "0";
  if (aDigits.length !== bDigits.length) return aDigits.length - bDigits.length;
  for (let i = 0; i < aDigits.length; i++) {
    const aValue = Number.parseInt(aDigits[i]!, 36);
    const bValue = Number.parseInt(bDigits[i]!, 36);
    if (aValue !== bValue) return aValue - bValue;
  }
  return 0;
}

function stableBlockId(id: string | undefined): boolean {
  return typeof id === "string" && /^b[0-9a-z]+$/.test(id);
}

function adoptUnboundSubAgentDeep(blocks: Block[], agentId: string): { block: SubAgentBlock; index: number; owner: Block[] } | null {
  const candidates: Array<{ block: SubAgentBlock; index: number; owner: Block[] }> = [];
  const collect = (owner: Block[]): void => {
    for (let index = 0; index < owner.length; index++) {
      const block = owner[index]!;
      if (block.kind === "subagent") {
        if (block.agentId === block.taskToolCallId && block.taskToolCallId &&
          (block.status === "pending" || block.status === "in_progress")) {
          candidates.push({ block, index, owner });
        }
        collect(block.entries);
      }
    }
  };
  collect(blocks);
  if (!candidates.length) return null;

  // Live blocks always receive nextBlockId() at creation. Sorting those ids
  // gives FIFO across the entire tree, independent of nesting depth. Legacy
  // blocks without a usable id keep traversal order; no synthetic timestamp is
  // introduced for restored data.
  const selected = candidates.every((candidate) => stableBlockId(candidate.block.id))
    ? candidates.reduce((best, candidate) =>
      compareBlockIds(candidate.block.id!, best.block.id!) < 0 ? candidate : best)
    : candidates[0]!;
  selected.block.agentId = agentId;
  return { block: selected.block, index: selected.index, owner: selected.owner };
}

/**
 * Aggregate SubAgent status from its spawning tool_call + nested entries.
 * A nested tool failure must NOT flip the card to terminal "failed": the
 * subagent may recover and keep running, and a terminal status would close
 * the strategy-2 interval (`findActiveSubAgent` only matches
 * pending/in_progress), leaking subsequent nested events to the top level
 * and making the later `task` completed update spawn a duplicate card.
 * Card-level failure comes only from the spawning `task` call's own status;
 * failed nested steps stay visible per-step (red icon + log line).
 */
function refreshSubAgentStatus(sub: SubAgentBlock): void {
  if (sub.status === "completed" || sub.status === "failed") return; // terminal wins
  const nested = sub.entries.filter((b): b is ToolBlock => b.kind === "tool");
  if (nested.some((b) => b.status === "pending" || b.status === "in_progress")) sub.status = "in_progress";
  else if (sub.taskToolCallId === null && nested.length > 0) sub.status = "completed";
}

/** Extract the SubAgent type from a task title ("Launch agent(X): ..." or "X Agent started"). */
function extractAgentType(title: string): string | null {
  const m = /Launch agent\(([^)]*)\)/.exec(title) ?? /(?:^|\s)([A-Za-z0-9_-]+) Agent started/.exec(title);
  return m ? m[1] || null : null;
}

/** Whether this update belongs inside a SubAgent (nested) rather than top-level. */
function isNestedUpdate(update: SessionUpdate): boolean {
  const kind = update.sessionUpdate;
  return (
    kind === "tool_call" ||
    kind === "tool_call_update" ||
    kind === "agent_message_chunk" ||
    kind === "agent_thought_chunk" ||
    kind === "plan"
  );
}

/** Wire check (0.5.19, verified live): the SubAgent's spawning tool_call.
 * Lowercased — CLI versions differ in casing ("task" vs "Task"). */
export function isTaskToolCall(update: SessionUpdate): boolean {
  return (
    (update.sessionUpdate === "tool_call" || update.sessionUpdate === "tool_call_update") &&
    typeof update.toolName === "string" &&
    update.toolName.toLowerCase() === "task"
  );
}

/**
 * The SubAgent interval currently open, i.e. the newest subagent card whose
 * spawning `task` call has not reached a terminal status. Verified on live
 * wire 0.5.19: events carry NO agentId — the flat nested activity between
 * `tool_call task` (pending/in_progress) and `tool_call_update task`
 * (completed/failed) belongs to that SubAgent.
 */
function findActiveSubAgentIndex(blocks: Block[]): number | null {
  for (let i = blocks.length - 1; i >= 0; i--) {
    const block = blocks[i]!;
    if (block.kind === "subagent" && (block.status === "pending" || block.status === "in_progress")) {
      return i;
    }
  }
  return null;
}

// --- compression history-item leak sanitizer (slash /compress) ---------------

/**
 * Wire behavior (probed, CLI 0.5.19 bundle): the ACP adapter bridges the
 * interactive UI's `addItem` as `agent_message_chunk` text, but items without
 * a `text` field are emitted as `JSON.stringify(item)` — the `/compress`
 * command (altNames summarize/compact) pushes exactly such an item:
 * `{"type":"compression","compression":{"isPending":false,
 * "originalTokenCount":98134,"newTokenCount":7855,"summary":"…"}}`. The raw
 * JSON renders as garbage in the transcript, so it is detected and replaced
 * with a readable notice; the carried-over conversation summary (the
 * `summary` field) is preserved as markdown text. A JSON blob torn across
 * chunks cannot be parsed and is left verbatim — the live CLI emits the blob
 * in a single chunk.
 */
interface CompressionHistoryItem {
  type?: unknown;
  compression?: {
    isPending?: unknown;
    originalTokenCount?: unknown;
    newTokenCount?: unknown;
    summary?: unknown;
  };
}

/** Scan the balanced JSON object starting at `start`, then shape-check it.
 * Returns null for torn JSON (no balanced end in this chunk) or a foreign
 * payload — callers keep the text verbatim in that case. */
function parseCompressionItem(text: string, start: number): { end: number; item: CompressionHistoryItem } | null {
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i]!;
    if (inString) {
      if (ch === "\\") i++; // skip the escaped char inside the string
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) {
        let item: CompressionHistoryItem;
        try {
          item = JSON.parse(text.slice(start, i + 1)) as CompressionHistoryItem;
        } catch {
          return null;
        }
        const c = item.compression;
        if (
          item.type === "compression" &&
          c !== null && typeof c === "object" &&
          typeof c.isPending === "boolean" &&
          (c.originalTokenCount === null || typeof c.originalTokenCount === "number") &&
          (c.newTokenCount === null || typeof c.newTokenCount === "number") &&
          (c.summary === undefined || typeof c.summary === "string")
        ) {
          return { end: i + 1, item };
        }
        return null;
      }
    }
  }
  return null; // torn JSON
}

function formatCompressionNotice(item: CompressionHistoryItem): string {
  const c = item.compression!;
  if (c.isPending) return l10n.t("正在压缩上下文…");
  return l10n.t(
    "上下文已压缩：{0} → {1} tokens",
    String(c.originalTokenCount ?? "?"),
    String(c.newTokenCount ?? "?"),
  );
}

function compressionSummaryOf(item: CompressionHistoryItem): string | null {
  const s = typeof item.compression!.summary === "string" ? item.compression!.summary.trim() : "";
  return s || null;
}

/** Write a completed item's fields onto an existing compression card (in-place
 * pending -> done upgrade). */
function applyCompletedCompressionFields(
  card: Extract<Block, { kind: "compression" }>,
  item: CompressionHistoryItem,
): void {
  card.notice = formatCompressionNotice(item);
  card.summary = compressionSummaryOf(item);
  card.newTokenCount = typeof item.compression?.newTokenCount === "number" ? item.compression.newTokenCount : null;
  card.isPending = false;
}

/**
 * On a COMPLETED compression item, resolve the stale in-progress status that
 * immediately precedes the new card. Two live shapes occur:
 *   1. "正在压缩..." streamed as a system text block -> strip that line
 *      (delete the block when nothing else survives);
 *   2. a pending compression card (isPending:true) -> upgrade THAT card in
 *      place (notice/summary/newTokenCount), never stack a second card.
 * Failure paths (no completed item) never call this, so their status line is
 * preserved verbatim. Returns the affected block index for change reporting.
 */
function resolveStaleCompressionStatus(
  blocks: Block[],
  completed: CompressionHistoryItem,
): { index: number; upgradedCard: boolean } | undefined {
  const last = lastBlock(blocks);
  if (!last) return undefined;

  if (last.kind === "compression" && last.isPending === true) {
    applyCompletedCompressionFields(last, completed);
    // The CLI also emits a "正在压缩..." text line alongside the pending card
    // on some paths — strip it too, but never touch anything else.
    const before = blocks[blocks.length - 2];
    if (before?.kind === "text" && before.system === true) {
      const remaining = stripCompressionStartLines(before.text);
      if (remaining === null) {
        blocks.splice(blocks.length - 2, 1);
      } else if (remaining !== before.text) {
        before.text = remaining;
        before.tokens = estimateTokens(remaining);
      }
    }
    return { index: blocks.length - 1, upgradedCard: true };
  }

  if (last.kind === "text" && last.system === true) {
    const remaining = stripCompressionStartLines(last.text);
    if (remaining === null) {
      blocks.pop();
      return { index: blocks.length, upgradedCard: false }; // former index of removed block
    }
    if (remaining !== last.text) {
      last.text = remaining;
      last.tokens = estimateTokens(remaining);
      return { index: blocks.length - 1, upgradedCard: false };
    }
  }
  return undefined;
}

/**
 * Append one streaming agent text chunk. Complete compression history items
 * become their own collapsible CompressionBlock (the summary is long — the
 * webview folds it); the remaining text merges normally. Torn or foreign JSON
 * stays verbatim (see parseCompressionItem).
 * Returns the lowest mutated/appended block index (P-1 change reporting).
 */
function appendAgentChunk(blocks: Block[], text: string): number | null {
  const MARKER = '{"type":"compression"';
  let rest = text;
  let first: number | null = null;
  const note = (i: number | undefined): void => {
    if (i !== undefined && (first === null || i < first)) first = i;
  };
  const append = (segment: string): number | undefined => {
    const system = isSystemStatusText(segment);
    const initKind = !system && isInitInfoText(segment) ? "init-index" : undefined;
    return appendTextToLast(blocks, "text", segment, system || initKind !== undefined, initKind);
  };
  for (;;) {
    const idx = rest.indexOf(MARKER);
    if (idx < 0) break;
    const parsed = parseCompressionItem(rest, idx);
    if (!parsed) break; // torn or foreign — remainder stays verbatim
    if (idx > 0) note(append(rest.slice(0, idx)));
    // A completed item supersedes the "正在压缩..." info line emitted at
    // compression start (or a pending card). Resolve it BEFORE pushing the
    // card so the stale status never survives into the transcript.
    if (parsed.item.compression?.isPending === false) {
      const resolved = resolveStaleCompressionStatus(blocks, parsed.item);
      if (resolved) {
        note(resolved.index);
        if (resolved.upgradedCard) {
          // The pending card became the completed card in place — no second
          // card. Continue parsing any text that follows the blob.
          rest = rest.slice(parsed.end);
          continue;
        }
      }
    }
    blocks.push({
      kind: "compression",
      id: nextBlockId(),
      notice: formatCompressionNotice(parsed.item),
      summary: compressionSummaryOf(parsed.item),
      newTokenCount: typeof parsed.item.compression?.newTokenCount === "number" ? parsed.item.compression.newTokenCount : null,
      isPending: parsed.item.compression?.isPending === true,
    });
    note(blocks.length - 1);
    rest = rest.slice(parsed.end);
  }
  if (rest) note(append(rest));
  return first;
}

/**
 * Todo-bookkeeping tools (todo_write / todo_read and the CLI's naming
 * variants). Every successful todo_write is mirrored by the CLI into a
 * `plan` session/update sent right after the completed tool_call_update
 * (Wire behavior, CLI 0.5.19 bundle: AcpSession.handleTodoWriteToolResult
 * maps rawInput.todos → {sessionUpdate:"plan",entries}), which renders as
 * the unified TaskList card — a generic tool card for the same call is
 * redundant noise, so the reducer drops it. todo_read only re-reads the
 * same list (no plan update) and is dropped as pure bookkeeping.
 */
const TODO_TOOL_NAMES = new Set(["todowrite", "todoread", "todoupdate"]);
function isTodoToolName(name: string | undefined): boolean {
  if (!name) return false;
  return TODO_TOOL_NAMES.has(name.toLowerCase().replace(/[-_\s]/g, ""));
}

/**
 * todo_write's raw input carries the full list (`{todos:[{task,status,
 * priority},…]}`). Mirror the CLI's plan-update mapping (bundle:
 * handleTodoWriteToolResult — content=task||description, status defaults
 * pending, priority defaults low) so transcripts restored from the CLI's
 * jsonl render the same unified TaskList card as the live path. Null when
 * the input carries no usable list — the call is then simply dropped.
 */
function planEntriesFromTodoInput(input: unknown): PlanEntryUi[] | null {
  const todos = (input as { todos?: unknown } | undefined)?.todos;
  if (!Array.isArray(todos)) return null;
  return todos.map((item) => {
    const todo = item as { task?: unknown; description?: unknown; status?: unknown; priority?: unknown };
    return {
      content: String(todo.task ?? todo.description ?? ""),
      status: todo.status === "in_progress" || todo.status === "completed" ? todo.status : "pending",
      priority: todo.priority === "high" || todo.priority === "medium" ? todo.priority : "low",
    };
  });
}

/**
 * One live TaskList per turn: `todo_write` pushes a full plan snapshot on
 * every call, so repeated updates must replace the current turn's card
 * instead of stacking one snapshot per write. Crossing a user block (a new
 * turn) starts a fresh card. Restored transcripts use the same rule, which
 * also collapses historical snapshots down to the last one per turn.
 */
function upsertPlanEntries(
  blocks: Block[],
  entries: PlanEntryUi[],
  create: () => Block,
): number {
  for (let i = blocks.length - 1; i >= 0; i -= 1) {
    const block = blocks[i]!;
    if (block.kind === "user") break;
    if (block.kind === "plan") {
      const merged: Block = { ...block, entries };
      recountBlockTokens(merged);
      blocks[i] = merged;
      return i;
    }
  }
  blocks.push(create());
  return blocks.length - 1;
}

/** Tick/untick one checklist entry by stable block id (P4) — the user-side
 * progress control (the TaskList card is checkable even when the agent never
 * drives the todo tool). Only flips `pending`/`completed`; an `in_progress`
 * item completing is the agent's claim and stays untouched. Returns the
 * mutated index, or null when the block/entry is not addressable (stale
 * webview state after a truncation — the card re-renders from the next
 * snapshot and the click is simply dropped). */
export function setPlanEntryStatus(
  blocks: Block[],
  blockId: string,
  index: number,
): number | null {
  for (let i = blocks.length - 1; i >= 0; i -= 1) {
    const block = blocks[i]!;
    if (block.kind !== "plan" || block.id !== blockId) continue;
    const entry = block.entries[index];
    if (!entry || entry.status === "in_progress") return null;
    const nextStatus = entry.status === "completed" ? "pending" : "completed";
    blocks[i] = {
      ...block,
      entries: block.entries.map((e, j) => (j === index ? { ...e, status: nextStatus } : e)),
    };
    return i;
  }
  return null;
}

/** Apply one session update to a block list (top-level transcript or a
 * SubAgent's entries). Mutates the list. Returns the lowest mutated/appended
 * block index, or null when the update touched no block (P-1 change
 * reporting). */
function applyUpdateToBlocks(blocks: Block[], update: SessionUpdate): number | null {
  switch (update.sessionUpdate) {
    case "agent_message_chunk":
      return update.content.type === "text" ? appendAgentChunk(blocks, update.content.text) : null;
    case "agent_thought_chunk":
      return update.content.type === "text" ? appendTextToLast(blocks, "thought", update.content.text) ?? null : null;
    case "user_message_chunk":
      // Live prompts: the host appends user blocks itself, so agent echo is
      // ignored. During `session/load` replay (M4) user turns arrive through
      // this notification and must be rendered.
      return update.content.type === "text" ? appendTextToLast(blocks, "user", update.content.text) ?? null : null;
    case "tool_call": {
      // Todo tools render ONLY as the unified TaskList card (see
      // isTodoToolName) — never as a generic tool card.
      if (isTodoToolName(update.toolName)) return null;
      const delegation = superTaskParseForTool(update.toolName, update.args);
      // The wire fields are passed AS THEY ARE (no `?? "pending"` /
      // `?? ""` fill-ins): ACP marks `status` optional and a
      // `tool_call_update` carries only the fields that changed. A missing
      // field means "not carried" — `upsertToolBlock` keeps the existing
      // value for an existing block and only defaults a NEW block to
      // pending.
      return upsertToolBlock(blocks, {
        kind: "tool",
        toolCallId: update.toolCallId,
        toolName: update.toolName,
        title: update.title,
        toolKind: update.kind,
        status: update.status,
        output: "",
        input: formatToolInput(update.args),
        ...(delegation?.tasks ? { superTasks: delegation.tasks } : {}),
        ...(delegation?.error ? { superTasksError: delegation.error } : {}),
        locations: update.locations,
        diff: extractDiff(update.content),
      });
    }
    case "tool_call_update": {
      if (isTodoToolName(update.toolName)) return null;
      const delegation = superTaskParseForTool(update.toolName, update.args);
      // Same discipline as `tool_call` above: no default fill-ins — a
      // status-less update must not resurrect a terminal card.
      return upsertToolBlock(blocks, {
        kind: "tool",
        toolCallId: update.toolCallId,
        toolName: update.toolName,
        title: update.title,
        toolKind: update.kind,
        status: update.status,
        output: extractTextOutput(update.content),
        input: formatToolInput(update.args),
        ...(delegation?.tasks ? { superTasks: delegation.tasks } : {}),
        ...(delegation?.error ? { superTasksError: delegation.error } : {}),
        locations: update.locations,
        diff: extractDiff(update.content),
      });
    }
    case "plan": {
      const entries = update.entries.map((e) => ({
        content: e.content,
        status: e.status,
        priority: e.priority,
      }));
      return upsertPlanEntries(blocks, entries, () => ({
        kind: "plan",
        id: nextBlockId(),
        entries,
      }));
    }
    default:
      return null;
  }
}

// --- protocol update application -------------------------------------------

/**
 * Whether one `session/update` carries visible agent output for the current
 * turn — streamed text, a thinking chunk, a tool call, or a plan. Used to
 * detect the "empty response" failure: the gateway returns a 200 with no
 * content, the CLI records an empty model turn and reports `end_turn`, and the
 * panel would otherwise render the user bubble with nothing after it (the
 * "发消息没反应" report). Metadata-only updates (available_commands_update,
 * current_mode_update) and the user's own echoed turn do NOT count as output.
 */
export function isAgentOutputUpdate(update: { sessionUpdate: string }): boolean {
  switch (update.sessionUpdate) {
    case "agent_message_chunk":
    case "agent_thought_chunk":
    case "tool_call":
    case "tool_call_update":
    case "plan":
      return true;
    default:
      return false;
  }
}

/**
 * Apply one `session/update` notification to the state (mutates `state`,
 * which the store owns between snapshots).
 *
 * SubAgent grouping, two strategies (both verified against iFlow CLI 0.5.19):
 * 1. If the notification carries an `agentId` (documented extension), nested
 *    updates are grouped into the agent's SubAgentBlock.
 * 2. Otherwise a state machine keyed on the `task` tool_call delimits the
 *    SubAgent interval: events between `tool_call task` (pending/in_progress)
 *    and `tool_call_update task` (completed/failed) are flat top-level
 *    updates that actually belong to the SubAgent.
 */
export function applySessionUpdate(
  state: SessionState,
  notification: SessionNotification,
  options: { replaying?: boolean } = {},
): number | null {
  const update = notification.update;

  // CLI 0.5.19 vendor iflow.js: adapter forwards update.agentId only;
  // its internal parentAgentId/timestamp are NOT forwarded to ACP. A task's
  // agentId therefore identifies its caller, not the newly spawned child.
  const agentId = extractAgentId(notification);
  const isTask = isTaskToolCall(update);
  const now = options.replaying ? undefined : Date.now();
  const stamp = (sub: SubAgentBlock): void => {
    if (sub.entries.length && sub.startedAt === undefined && now !== undefined) sub.startedAt = now;
    if ((sub.status === "completed" || sub.status === "failed") && sub.completedAt === undefined && now !== undefined) sub.completedAt = now;
  };
  const finish = (sub: SubAgentBlock): number | null => {
    stamp(sub);
    if (sub.status === "completed" || sub.status === "failed") closeOpenSubAgents(sub.entries, now);
    // Refresh only the affected ancestor chain; their inclusive sum counts
    // each leaf once without re-folding every card in the transcript.
    refreshSubAgentTokens(state, sub.agentId);
    return findSubAgentIndex(state.blocks, sub.agentId);
  };
  if (isTask && (update.sessionUpdate === "tool_call" || update.sessionUpdate === "tool_call_update")) {
    let ref = findSubAgentRef(state.blocks, update.toolCallId);
    const created = !ref;
    if (!ref) {
      const parent = agentId
        ? findSubAgentRef(state.blocks, agentId) ?? adoptUnboundSubAgentDeep(state.blocks, agentId)
        : null;
      const owner = parent?.block.entries ?? state.blocks;
      const title = update.title || update.toolName || l10n.t("\u5b50\u4ee3\u7406");
      const sub: SubAgentBlock = {
        kind: "subagent", id: nextBlockId(), agentId: update.toolCallId,
        taskToolCallId: update.toolCallId, title, status: update.status ?? "in_progress",
        agentType: extractAgentType(title), entries: [],
      };
      owner.push(sub);
      ref = { block: sub, owner, index: owner.length - 1 };
      if (parent) stamp(parent.block);
    }
    const sub = ref.block;
    if (update.status) sub.status = update.status;
    if (update.title && !sub.agentType) {
      const type = extractAgentType(update.title);
      if (type) { sub.agentType = type; sub.title = update.title; }
    }
    // Keep the spawning task only in its own child's transcript.
    if (!created) applyUpdateToBlocks(sub.entries, update);
    return finish(sub);
  }
  if (agentId && isNestedUpdate(update)) {
    let ref = findSubAgentRef(state.blocks, agentId) ?? adoptUnboundSubAgentDeep(state.blocks, agentId);
    if (!ref) {
      const title = (update.sessionUpdate === "tool_call" || update.sessionUpdate === "tool_call_update"
        ? update.title || update.toolName : undefined) ?? l10n.t("\u5b50\u4ee3\u7406");
      const sub: SubAgentBlock = { kind: "subagent", id: nextBlockId(), agentId,
        taskToolCallId: null, title, status: "in_progress", agentType: null, entries: [] };
      state.blocks.push(sub);
      ref = { block: sub, owner: state.blocks, index: state.blocks.length - 1 };
    }
    applyUpdateToBlocks(ref.block.entries, update);
    refreshSubAgentStatus(ref.block);
    return finish(ref.block);
  }
  const activeIdx = findActiveSubAgentIndex(state.blocks);
  if (activeIdx !== null && isNestedUpdate(update)) {
    const active = state.blocks[activeIdx] as SubAgentBlock;
    applyUpdateToBlocks(active.entries, update);
    refreshSubAgentStatus(active);
    return finish(active);
  }

  const replaying = options.replaying;
  switch (update.sessionUpdate) {
    case "user_message_chunk":
      // Live prompts: the host appends user blocks itself (beginUserPrompt),
      // so the agent's echo is always ignored — an echo reaching an EMPTY
      // transcript can only be a stale chunk from an abandoned turn (新会话
      // cleared mid-flight), never the user's real message. During
      // `session/load` replay (M4) user turns arrive through this
      // notification and must be rendered.
      if (replaying && update.content.type === "text") {
        return appendTextToLast(state.blocks, "user", update.content.text) ?? null;
      }
      return null;
    case "agent_message_chunk":
    case "agent_thought_chunk":
    case "tool_call":
    case "tool_call_update":
    case "plan":
      return applyUpdateToBlocks(state.blocks, update);
    case "available_commands_update":
      state.commands = update.availableCommands;
      return null;
    case "current_mode_update":
      // Plan mode 已移除：CLI 若仍报 plan，归一到可用的非 plan 模式（见
      // withoutPlanModes）。其余未知 id 原样保留（agent 可能新增模式）。
      // `_meta.modes` may arrive LATER than the first mode change (observed on
      // session/new): remember the id instead of dropping it forever.
      if (state.modes) {
        state.modes = withoutPlanModes({ ...state.modes, currentModeId: update.currentModeId });
        state.pendingModeId = null; // applied; a stale pending must not win on a later setMeta
      } else {
        state.pendingModeId = update.currentModeId;
      }
      return null;
    default:
      return null;
  }
}

export function extractTextOutput(content: unknown): string {
  if (!Array.isArray(content)) return "";
  let text = "";
  for (const item of content as Array<{ type: string; content?: { type?: string; text?: string } }>) {
    if (item?.type === "content" && item.content?.type === "text" && typeof item.content.text === "string") {
      text += item.content.text;
    }
  }
  return text;
}

/** First structured diff block (`{type:"diff", path, oldText, newText}`), if any. */
export function extractDiff(content: unknown): ToolDiffUi | null {
  if (!Array.isArray(content)) return null;
  for (const item of content as Array<{ type?: string; path?: unknown; oldText?: unknown; newText?: unknown }>) {
    if (item?.type === "diff" && typeof item.path === "string") {
      return {
        path: item.path,
        oldText: typeof item.oldText === "string" ? item.oldText : null,
        newText: typeof item.newText === "string" ? item.newText : null,
      };
    }
  }
  return null;
}

// --- MCP edit-tool diff synthesis -------------------------------------------
// Wire behavior (probed, CLI 0.5.19 bundle): built-in edit tools emit a
// structured `{type:"diff"}` content block, but MCP tool results are flattened
// to plain text (`returnDisplay` → `{type:"content", text}`) — MCP edits never
// carry a diff on the wire. The tool parameters DO travel on the wire
// (`tool_call_update(in_progress).args`), so the host reconstructs a diff from
// the args plus the post-edit disk content: `newText` = the file as it is on
// disk now, `oldText` = that content with each edit's new fragment reversed
// back to its old fragment. Same whole-file semantics as built-in diffs, so
// revert (write oldText back) and openDiff keep working unchanged.

/** Files above this size skip synthesis — the diff card and its token recount
 * are not worth megabytes of payload on every snapshot push. */
export const MAX_SYNTH_DIFF_CHARS = 256 * 1024;

/**
 * File-path fields commonly carried by tool args (edit AND read tools alike).
 * Deliberately loose: the host snapshots the path's disk content before the
 * tool runs and compares after it completes — a non-editing tool leaves the
 * content unchanged and produces no diff, so over-matching is harmless while
 * under-matching would hide a real edit. Directory-ish values simply fail the
 * host's file read and are skipped.
 */
const TOOL_PATH_KEYS = ["file_path", "absolute_path", "filePath", "path", "file", "filename", "target_file"] as const;

/** First recognized file path in a tool's args, if any. */
export function parseToolFilePath(args: unknown): string | null {
  if (!args || typeof args !== "object" || Array.isArray(args)) return null;
  return pickEditString(args as Record<string, unknown>, TOOL_PATH_KEYS);
}

/** Disk state captured before the tool executed. `content === null` means the
 * file did not exist yet (a creation is coming). */
export interface PreEditSnapshot {
  path: string;
  content: string | null;
}

/**
 * Pure before/after comparison for the snapshot strategy — works for ANY
 * editing tool regardless of name or arg shape:
 * missing→content = creation, content→missing = deletion, differing =
 * modification, equal/oversized = no diff.
 */
export function snapshotEditDiff(pre: PreEditSnapshot, postContent: string | null): ToolDiffUi | null {
  if (pre.content === null && postContent === null) return null;
  if (pre.content !== null && postContent === null) {
    if (pre.content.length > MAX_SYNTH_DIFF_CHARS) return null;
    return { path: pre.path, oldText: pre.content, newText: null };
  }
  if (pre.content === null && postContent !== null) {
    if (postContent.length > MAX_SYNTH_DIFF_CHARS) return null;
    return { path: pre.path, oldText: null, newText: postContent };
  }
  if (pre.content === postContent) return null;
  if (pre.content!.length > MAX_SYNTH_DIFF_CHARS || postContent!.length > MAX_SYNTH_DIFF_CHARS) return null;
  return { path: pre.path, oldText: pre.content, newText: postContent };
}

export interface ParsedEditArgs {
  path: string;
  /**
   * Edits in forward application order (old → new). `expectedReplacements`
   * is `Infinity` for `replace_all` edits (see REPLACE_ALL_EXPECTED).
   */
  edits: Array<{ oldText: string; newText: string; expectedReplacements: number }>;
}

const EDIT_PATH_KEYS = ["file_path", "path", "filePath", "absolute_path"] as const;
const EDIT_PAIR_KEYS: Array<[old: string, new: string]> = [
  ["old_string", "new_string"],
  ["old_text", "new_text"],
  ["oldText", "newText"],
  ["old", "new"],
];

/** Sentinel for a `replace_all` edit: every occurrence was replaced, so the
 * reversal requires a positive match count but not an exact one. */
const REPLACE_ALL_EXPECTED = Number.POSITIVE_INFINITY;

function pickEditString(obj: Record<string, unknown>, keys: readonly string[]): string | null {
  for (const key of keys) {
    const v = obj[key];
    if (typeof v === "string") return v;
  }
  return null;
}

function pickEditPair(obj: Record<string, unknown>): { oldText: string; newText: string } | null {
  for (const [oldKey, newKey] of EDIT_PAIR_KEYS) {
    const oldText = obj[oldKey];
    const newText = obj[newKey];
    if (typeof oldText === "string" && typeof newText === "string") return { oldText, newText };
  }
  return null;
}

/** Per-edit replacement count: `replace_all` → Infinity, an explicit positive
 * integer → that count, anything else → 1. Both top-level and batch-item
 * positions are supported by MCP edit tools. */
function pickExpectedReplacements(obj: Record<string, unknown>): number {
  if (obj.replace_all === true) return REPLACE_ALL_EXPECTED;
  const value = obj.expected_replacements;
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : 1;
}

/**
 * Recognize MCP edit-tool arguments (desktop-commander `edit_block`
 * `{file_path, old_string, new_string}`, `fast_edit_block`
 * `{path, old_text, new_text}`, batch `edits: [...]`, and the generic
 * `{path, oldText, newText}` shape). Returns null for anything that is not
 * unambiguously a text replacement with a file path — write-style args
 * (content without an old fragment) are deliberately rejected because the
 * pre-edit content cannot be reconstructed from them.
 */
export function parseEditArgs(args: unknown): ParsedEditArgs | null {
  if (!args || typeof args !== "object" || Array.isArray(args)) return null;
  const obj = args as Record<string, unknown>;
  const path = pickEditString(obj, EDIT_PATH_KEYS);
  if (!path) return null;
  const expected = pickExpectedReplacements(obj);
  if (Array.isArray(obj.edits)) {
    const edits: ParsedEditArgs["edits"] = [];
    for (const raw of obj.edits) {
      if (!raw || typeof raw !== "object") return null;
      const pair = pickEditPair(raw as Record<string, unknown>);
      if (!pair) return null;
      edits.push({ ...pair, expectedReplacements: pickExpectedReplacements(raw as Record<string, unknown>) });
    }
    return edits.length > 0 ? { path, edits } : null;
  }
  const pair = pickEditPair(obj);
  if (!pair) return null;
  return { path, edits: [{ ...pair, expectedReplacements: expected }] };
}

function countOccurrences(haystack: string, needle: string): number {
  let count = 0;
  let from = 0;
  for (;;) {
    const at = haystack.indexOf(needle, from);
    if (at === -1) return count;
    count++;
    from = at + needle.length;
  }
}

/**
 * Rebuild the pre-edit content from the post-edit file: undo each edit in
 * reverse order by replacing its new fragment with the old fragment. Bails
 * (null) when a fragment is missing or appears a different number of times
 * than the tool replaced — the file was likely edited again afterwards, and a
 * guessed diff would poison the revert flow (AGENTS.md pitfall #6 discipline:
 * never let a fabricated diff reach the write path).
 */
export function synthesizeEditDiff(parsed: ParsedEditArgs, postEdit: string): ToolDiffUi | null {
  if (postEdit.length > MAX_SYNTH_DIFF_CHARS) return null;
  let oldFull = postEdit;
  for (let i = parsed.edits.length - 1; i >= 0; i--) {
    const { oldText, newText, expectedReplacements } = parsed.edits[i]!;
    if (newText === oldText) continue;
    if (newText === "") return null; // deletion: no anchor to reverse-locate
    const count = countOccurrences(oldFull, newText);
    if (expectedReplacements === REPLACE_ALL_EXPECTED) {
      // `replace_all`: the tool replaced every occurrence, so any positive
      // count is plausible — no anchor means we cannot reverse-locate.
      if (count === 0) return null;
    } else if (count !== expectedReplacements) return null;
    oldFull = oldFull.split(newText).join(oldText);
  }
  if (oldFull === postEdit) return null;
  return { path: parsed.path, oldText: oldFull, newText: postEdit };
}

/** Find a tool block by `toolCallId`, recursing into SubAgent entries. */
export function findToolBlockById(blocks: Block[], toolCallId: string): ToolBlock | null {
  for (const block of blocks) {
    if (block.kind === "tool" && block.toolCallId === toolCallId) return block;
    if (block.kind === "subagent") {
      const nested = findToolBlockById(block.entries, toolCallId);
      if (nested) return nested;
    }
  }
  return null;
}

/**
 * Locate a tool block anywhere in the SubAgent tree and report the TOP-LEVEL
 * block index owning it (the P-1 patch anchor). Top-level blocks are scanned
 * newest-first so a replayed duplicate resolves to the latest card; the recursive
 * `findToolBlockById` reaches grandchildren and deeper instead of the old
 * one-level `entries.find` which silently lost deep MCP-derived agents.
 */
function findToolBlockTopLevel(blocks: Block[], toolCallId: string): { index: number; block: ToolBlock } | null {
  for (let i = blocks.length - 1; i >= 0; i--) {
    const block = blocks[i]!;
    const target = block.kind === "tool"
      ? (block.toolCallId === toolCallId ? block : null)
      : block.kind === "subagent"
        ? findToolBlockById(block.entries, toolCallId)
        : null;
    if (target) return { index: i, block: target };
  }
  return null;
}

/** Whether a tool call is nested under a SubAgent card. */
export function isSubAgentToolCall(blocks: Block[], toolCallId: string): boolean {
  for (const block of blocks) {
    if (block.kind !== "subagent") continue;
    if (findToolBlockById(block.entries, toolCallId)) return true;
    if (isSubAgentToolCall(block.entries, toolCallId)) return true;
  }
  return false;
}

/**
 * Attach a host-synthesized diff to a tool block that has none (the wire diff
 * always wins — a later structured update is never overwritten). Returns the
 * top-level mutated index for P-1 reporting, or null when the block is gone
 * or already carries a diff.
 */
export function attachSynthesizedDiff(state: SessionState, toolCallId: string, diff: ToolDiffUi): number | null {
  const found = findToolBlockTopLevel(state.blocks, toolCallId);
  if (!found || found.block.diff !== null) return null;
  found.block.diff = diff;
  recountBlockTokens(found.block);
  // Nested entries mutate in place; their top-level card rides the patch.
  return found.index;
}

/**
 * 把宿主执行 `super-agent` 管理动作后的真实结果回填到对应工具块。
 *
 * 日志/回执之外的第三处落点：动作卡据此把「工具帧 completed」的绿色已完成
 * 换成真实结果（全 ok 才完成，not-found/失败给警告色与原因）。按 toolCallId
 * 查找，兼容嵌在 SubAgent 卡里的工具块；返回顶层变更索引供 P-1 blockPatch。
 * 重复回填（同一工具帧重放）直接覆盖，结果以最后一次宿主执行为准。
 */
export function attachSuperActionResult(
  state: SessionState,
  toolCallId: string,
  result: NonNullable<ToolBlock["superActionResult"]>,
  actions?: SuperDirectiveAction[] | null,
): number | null {
  for (let i = state.blocks.length - 1; i >= 0; i--) {
    const block = state.blocks[i]!;
    if (block.kind === "tool") {
      if (block.toolCallId !== toolCallId) continue;
      block.superActionResult = result;
      if (actions) block.superActions = actions;
      return i;
    }
    if (block.kind !== "subagent") continue;
    const nested = block.entries.find(
      (e): e is ToolBlock => e.kind === "tool" && e.toolCallId === toolCallId,
    );
    if (nested) {
      nested.superActionResult = result;
      if (actions) nested.superActions = actions;
      return i;
    }
  }
  return null;
}

// --- host-level transitions -------------------------------------------------

// --- CLI slash-command vs. literal-text disambiguation -----------------------
// Wire behavior (probed against the iFlow CLI 0.5.19 bundle, ACP prompt
// handler `I8u` + path heuristic `T8u`): a prompt whose *trimmed* text starts
// with "/" is parsed as a slash command — an unknown first token is answered
// with "Unknown command: …" and never reaches the model. Invocations that
// look like filesystem paths are exempt. We mirror that tokenization here:
// known commands and path-like text pass through verbatim; anything else
// gets a zero-width space (U+200B) prepended so the CLI's
// `trim().startsWith("/")` gate fails and the text is delivered as a plain
// prompt. U+200B is category Cf — NOT removed by String.prototype.trim().

/** Path-shape regexes mirrored from CLI 0.5.19 (`lIe`). */
const CLI_PATH_PATTERNS = [
  /^\/[a-zA-Z0-9._-]+/, // UNIX_ABSOLUTE
  /^([a-zA-Z]:[/\\]|\\\\[a-zA-Z0-9._-]+[/\\])/, // WINDOWS_ABSOLUTE (drive / UNC)
  /^~[a-zA-Z0-9._-]*[/\\]/, // HOME_SHORTCUT
  /^(\.?\/|\.\.\/)/, // UNIX_RELATIVE
  /^(\.\\|\.\.\\)/, // WINDOWS_RELATIVE
];
/** Well-known absolute-path roots exempted by the CLI (`yso`). */
const CLI_UNIX_DIRS = [
  "bin", "sbin", "etc", "var", "usr", "opt", "tmp", "home", "root", "lib",
  "lib64", "dev", "proc", "sys", "run", "snap", "srv", "mnt", "media", "boot",
  "data", "Users", "Library", "Applications", "System",
];
const CLI_WINDOWS_DIRS = [
  "Windows", "Program Files", "Program Files (x86)", "ProgramData", "Users",
  "Documents", "Downloads", "Desktop", "Pictures", "Music", "Videos",
  "AppData", "System32", "SysWOW64", "Temp", "Programs",
];
/** Directory names exempted after "name<space>path" (`T8u` n-branch). */
const CLI_KNOWN_DIRS = [
  "Program", "Program Files", "Windows", "System32", "Users", "Documents",
  "Desktop", "Downloads",
];

function looksLikeCliPath(m: string, d: string): boolean {
  const sepAfter = d.startsWith("/") || d.startsWith("\\");
  const spaceSepAfter = d.startsWith(" ") && (d.slice(1).includes("/") || d.slice(1).includes("\\"));
  if (/^[A-Z]/.test(m) && sepAfter) return true; // Capitalized/dir + "/rest"
  if (CLI_PATH_PATTERNS.some((re) => re.test(m))) return true;
  if (spaceSepAfter && (CLI_KNOWN_DIRS.includes(m) || CLI_KNOWN_DIRS.some((u) => m.startsWith(u)))) {
    return true;
  }
  const lower = m.toLowerCase();
  return (
    ((CLI_UNIX_DIRS.includes(lower) || CLI_WINDOWS_DIRS.includes(lower)) && sepAfter) ||
    (/^[a-zA-Z]$/.test(m) && d.startsWith(":")) // "C:/…" — drive letter token
  );
}

/**
 * Text the CLI agent should receive for a user prompt. Known slash commands
 * and path-like invocations pass through verbatim (the CLI runs / exempts
 * them); every other "/"-leading text is zero-width-escaped so it cannot be
 * mistaken for a command. Non-slash text is returned unchanged.
 *
 * VERSION-BOUND (review B3): the splitting/escaping rules below mirror the
 * CLI's private command parser, probed against CLI 0.5.19 — first-word
 * whitespace split, name/altName match, path exemption. They are NOT a
 * general slash-command grammar. If the CLI changes how it tokenizes "/"
 * input (upgrade or vendor swap), re-probe this function against the new
 * bundle before trusting the pass-through/escape split; a drift here either
 * silently swallows user text starting with "/" or sends a real command as
 * escaped prose.
 */
export function toAgentPromptText(text: string, commands: readonly SlashCommand[]): string {
  const s = text.trim();
  if (!s.startsWith("/") || commands.length === 0) return text;
  const a = s.slice(1);
  const sep = a.search(/[/\\]/);
  const space = a.indexOf(" ");
  let m: string;
  let d: string;
  if (sep !== -1 && (space === -1 || sep < space)) {
    m = a.slice(0, sep);
    d = a.slice(sep);
  } else if (space !== -1) {
    m = a.slice(0, space);
    d = a.slice(space);
  } else {
    m = a;
    d = "";
  }
  if (looksLikeCliPath(m, d)) return text;
  // The CLI splits by whitespace and matches the first word against command
  // names / altNames — mirror that exactly (so "/init foo" runs the command
  // while "/init/foo" — one whitespace word — does not).
  const firstWord = a.trim().split(/\s+/)[0] ?? "";
  const known = commands.some(
    (c) => c.name === firstWord || (c._meta?.altName ?? []).includes(firstWord),
  );
  if (known) return text;
  return "\u200B" + s;
}

// --- compression command detection ------------------------------------------
// Vendor evidence: the built-in CLI defines the compression command in
// `vendor/iflow-fork/bundle/iflow.js:5285` as
//   `{ name: "compress", altNames: ["summarize", "compact"], kind: "built-in" }`
// and only parses a prompt as a command when `prompt[0].text.trim()` starts
// with "/". The host needs the same judgement before rewriting user input, so
// both sides share this pure predicate instead of re-deriving it ad hoc.

/** Compression command names, mirrored from the vendored CLI bundle. */
export const COMPRESSION_COMMAND_NAMES: ReadonlySet<string> = new Set([
  "compress",
  "summarize",
  "compact",
]);

/**
 * Whether `text` invokes the CLI's compression command. Returns the canonical
 * name `"compress"` for `/compress`, `/summarize` and `/compact` (any casing,
 * optional trailing arguments), or `null` otherwise. Leading whitespace and
 * newlines are tolerated because the CLI trims before its "/" check; path-like
 * input (`/usr/bin/node`), double slashes (`//compress`) and a bare "/" with a
 * space (`/ compress`) are not commands.
 */
export function parseCompressionCommand(text: string): string | null {
  const trimmed = text.trimStart();
  if (!trimmed.startsWith("/")) return null;
  const firstToken = trimmed.slice(1).split(/\s+/)[0] ?? "";
  if (firstToken === "") return null;
  return COMPRESSION_COMMAND_NAMES.has(firstToken.toLowerCase()) ? "compress" : null;
}

export function beginUserPrompt(
  state: SessionState,
  text: string,
  images?: string[],
  files?: { name: string; path: string }[],
  /**
   * 消息来源渠道：`"qq"` 表示这条用户消息由 QQ 机器人转来（宿主注入），
   * 不是本机用户的直接输入。转录里必须可区分（webview 渲染 QQ 徽标）。
   */
  origin?: "qq",
  /**
   * 每张图片的说明（多模态方案 C），与 `images` 同下标。缺失/短数组按空串
   * 处理；只有真的有说明时才写进块，旧转录没有该字段仍可读。
   */
  imageCaptions?: string[],
): number {
  // Mirror the agent-facing attachment list in the transcript so the user
  // message block shows exactly what the agent was told about the files.
  const fileNote =
    files && files.length > 0
      ? "\n" + files.map((f) => `（文件：${f.name} → ${f.path}）`).join("\n")
      : "";
  const full = text + fileNote;
  const originField = origin ? { origin } : {};
  const hasImages = !!images && images.length > 0;
  const captions = hasImages && imageCaptions && imageCaptions.some((c) => !!c && c.trim() !== "")
    ? imageCaptions.map((c) => (typeof c === "string" ? c : ""))
    : undefined;
  state.blocks.push(
    hasImages
      ? {
          kind: "user",
          text: full,
          images: images!,
          ...(captions ? { imageCaptions: captions } : {}),
          id: nextBlockId(),
          ...originField,
        }
      : { kind: "user", text: full, id: nextBlockId(), ...originField },
  );
  state.status = "streaming";
  state.stopReason = null;
  state.errorMessage = null;
  // The previous turn's prediction describes the previous turn — never let it
  // sit above the composer while a new request is already in flight.
  state.nextStepSuggestions = [];
  state.nextStepLoading = false;
  return state.blocks.length - 1;
}

/** Write the turn-end prediction projection (non-blocks metadata). */
export function setNextStepSuggestions(state: SessionState, suggestions: string[]): void {
  state.nextStepSuggestions = suggestions;
}

/** Publish the "prediction in flight" flag (same non-blocks metadata channel
 * as the chips): the composer renders a loading pill in the chips' slot so a
 * slow dedicated model call is visible rather than invisible. */
export function setNextStepLoading(state: SessionState, loading: boolean): void {
  state.nextStepLoading = loading;
}

// --- QQ remote tasks (Wave2-B) ----------------------------------------------
// The QQ board is non-blocks metadata exactly like `superSessions`: it rides
// the blockPatch tail channel, so NONE of these reducers touches `blocks` and
// none of them reports a block mutation index (the returned numbers below are
// projection indices, never feed them to the store's `noteMutationIndex`).

/**
 * Replace the whole QQ task projection (board refresh / restore).
 * Returns the new row count.
 */
export function setQqTasks(state: SessionState, tasks: QqTaskUi[]): number {
  state.qqTasks = tasks;
  return tasks.length;
}

/**
 * Insert or replace ONE task by `taskId`.
 *
 * - Existing id: the row is REPLACED IN PLACE so the board row does not jump
 *   while a task progresses (stable ordering).
 * - New id: APPENDED at the tail. Never spliced into the middle — the board's
 *   ordering must stay append-only, mirroring the blockPatch tail-anchor
 *   discipline this projection rides on.
 *
 * Returns the task's index in `qqTasks` (a projection index, NOT a transcript
 * block index).
 */
export function upsertQqTask(state: SessionState, task: QqTaskUi): number {
  const index = state.qqTasks.findIndex((t) => t.taskId === task.taskId);
  if (index >= 0) {
    state.qqTasks[index] = task;
    return index;
  }
  state.qqTasks.push(task);
  return state.qqTasks.length - 1;
}

/**
 * Drop one task by id. Returns whether a row was removed; remaining rows keep
 * their relative order (no reordering on removal).
 */
export function removeQqTask(state: SessionState, taskId: string): boolean {
  const index = state.qqTasks.findIndex((t) => t.taskId === taskId);
  if (index < 0) return false;
  state.qqTasks.splice(index, 1);
  return true;
}

/** List markers the fallback path strips ("- foo", "1. foo", "2、foo"). */
const SUGGESTION_MARKER = /^\s*(?:[-*•]|\d+[.)、])\s*/;

/**
 * Normalize candidate suggestion strings: strip list markers, drop empty /
 * overlong / duplicate entries, cap the list. Shared by the standalone
 * next-step parser and the merged turn-end envelope parser.
 */
export function sanitizeSuggestions(values: readonly unknown[], max = 3): string[] {
  const out: string[] = [];
  for (const value of values) {
    if (typeof value !== "string") continue;
    const text = value.replace(SUGGESTION_MARKER, "").trim();
    if (!text || text.length > 120 || out.includes(text)) continue;
    out.push(text);
    if (out.length >= Math.max(0, max)) break;
  }
  return out;
}

/**
 * Parse one next-step prediction. The prompt asks for a bare JSON array, but
 * thinking models routinely wrap it in a ```json fence or prefix a sentence —
 * dig the first JSON array out (fence first, whole reply second) and fall
 * back to numbered/bulleted lines so a formatting drift does not throw the
 * whole prediction away. Pure: trims markers, drops duplicates/overlong
 * entries, caps the list.
 */
export function parseNextStepSuggestions(raw: string, max = 3): string[] {
  const text = raw.trim();
  const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  const sources = fence?.[1] ? [fence[1], text] : [text];
  for (const source of sources) {
    const start = source.indexOf("[");
    const end = source.lastIndexOf("]");
    if (start < 0 || end <= start) continue;
    try {
      const parsed: unknown = JSON.parse(source.slice(start, end + 1));
      if (Array.isArray(parsed)) return sanitizeSuggestions(parsed, max);
    } catch {
      // Not JSON — try the next source, then the line fallback below.
    }
  }
  return sanitizeSuggestions(text.split(/\r?\n/), max);
}

/** Structural subset of an injected item that the category counters need.
 * Both full InjectedContextItem and the body-free PreInjectedContextItem
 * satisfy it, so the message-flow card, its notice and the empty-state
 * summary all count categories the same way. */
export type InjectedItemShape = Pick<
  InjectedContextItem,
  "kind" | "label" | "path" | "from" | "connected" | "scope"
>;

/** Category counts over an injected-item list. `files` dedupes by the source
 * memory file (context-file path or a knowledge import's `from`), matching
 * the card's historical "one row per project memory file" behaviour. */
export function injectedCategoryCounts(items: readonly InjectedItemShape[]): {
  system: number;
  memory: number;
  files: number;
  knowledge: number;
  mcp: number;
  mcpCarried: number;
  mcpProject: number;
} {
  const system = items.filter((i) => i.kind === "system").length;
  const memory = items.filter((i) => i.kind === "memory").length;
  const files = new Set([
    ...items.filter((i) => i.kind === "context-file").map((i) => i.path ?? i.label),
    ...items.filter((i) => i.kind === "knowledge" && i.from).map((i) => i.from!),
  ]).size;
  const knowledge = items.filter((i) => i.kind === "knowledge").length;
  const mcpItems = items.filter((i) => i.kind === "mcp");
  const mcpCarried = mcpItems.filter((i) => i.connected !== false).length;
  const mcpProject = mcpItems.filter((i) => i.scope === "project" || i.scope === "both").length;
  return { system, memory, files, knowledge, mcp: mcpItems.length, mcpCarried, mcpProject };
}

/**
 * Narrow host-collected items into the body-free pre-session summary. The
 * shaping (kind / label / path / chars) is identical to what the message-flow
 * card renders; only the full body is dropped — this summary never shows it.
 * Returns null for an empty collection so the webview renders nothing.
 */
export function shapePreInjectedContext(items: readonly InjectedContextItem[]): PreInjectedContext | null {
  if (items.length === 0) return null;
  const shaped: PreInjectedContextItem[] = items.map((item) => ({
    kind: item.kind,
    label: item.label,
    ...(item.path ? { path: item.path } : {}),
    ...(item.from ? { from: item.from } : {}),
    ...(item.connected !== undefined ? { connected: item.connected } : {}),
    ...(item.scope ? { scope: item.scope } : {}),
    chars: item.content.length,
  }));
  return { items: shaped, tokens: items.reduce((sum, item) => sum + estimateTokens(item.content), 0) };
}

/** Write the non-blocks pre-session summary without touching `blocks`. */
export function setPreInjectedContext(state: SessionState, value: PreInjectedContext | null): void {
  state.preInjectedContext = value ?? undefined;
}

/**
 * Insert the auto-injected-context card (first prompt of a session). The
 * host collects the items (acp-context-report Mod snapshot, or the disk
 * fallback when the bundled CLI carries no Mod) PLUS the MCP tool
 * declarations the request carries (mcp-status Mod, one item per server —
 * the CLI turns every connected server's tools into functionDeclarations on
 * EVERY request and the wire never reports them), and this reducer composes
 * the block with its one-line notice. Returns the inserted index for the
 * store's `mutatedFrom` incremental path, or null when the transcript
 * already carries a card.
 *
 * Idempotent by design: the card lives BEFORE the first user block, and
 * deleting/edit-resending that message truncates FROM the user block — the
 * card survives while the user blocks vanish, so the host's "no user block
 * yet" gate re-opens on the next send. Without this guard the resend inserts
 * a second card (user-reported duplicates, differing only in token count).
 * The guard also covers the fire-and-forget poll racing a concurrent insert.
 */
export function appendInjectedContext(
  state: SessionState,
  items: InjectedContextItem[],
): number | null {
  if (state.blocks.some((b) => b.kind === "injected")) return null;
  const parts: string[] = [];
  const counts = injectedCategoryCounts(items);
  if (counts.system > 0) parts.push(l10n.t("系统提示词"));
  if (counts.memory > 0) parts.push(l10n.t("全局记忆"));
  if (counts.files > 0) parts.push(l10n.t("{0} 个项目记忆文件", String(counts.files)));
  if (counts.knowledge > 0) parts.push(l10n.t("{0} 个知识库文档", String(counts.knowledge)));
  // NOTE (2026-11-18): the main panel session is spawned with all MCP servers
  // disabled (process-level sentinel) and no longer queries mcp-status, so it
  // does not produce MCP items in practice. This branch is intentionally kept
  // intact: it is still covered by session-state.test.ts and may be reused when
  // a child session's context is projected into an injected card. Do not strip
  // it as "dead" without revisiting those call sites first.
  if (counts.mcp > 0) {
    const unloaded = counts.mcp - counts.mcpCarried;
    const carried = counts.mcpCarried;
    if (carried > 0) parts.push(l10n.t("{0} 个 MCP 服务器", String(carried)));
    if (unloaded > 0) parts.push(l10n.t("{0} 个 MCP 服务器未连接", String(unloaded)));
    // Scope is host-computed from the two settings files the CLI merges; naming
    // it here is the only place the user learns a server came from the project.
    if (counts.mcpProject > 0) parts.push(l10n.t("{0} 个来自项目配置", String(counts.mcpProject)));
  }
  const block: Block = {
    kind: "injected",
    id: nextBlockId(),
    notice: l10n.t("这次请求还自动带上了 {0} 项内容：{1}", String(items.length), parts.join("、")),
    items,
    // Fixed per-request overhead the model carries before the user's text —
    // shown on the collapsed header (and kept after payload eviction).
    tokens: items.reduce((sum, item) => sum + estimateTokens(item.content), 0),
  };
  // The host inserts this card asynchronously (it polls the Mod report), so
  // it can arrive AFTER the user block it explains. Insert before the first
  // user block — the card always reads as "here is what the model will see",
  // never as a post-hoc annotation of the message.
  const firstUser = state.blocks.findIndex((b) => b.kind === "user");
  if (firstUser === -1) {
    state.blocks.push(block);
    return state.blocks.length - 1;
  }
  state.blocks.splice(firstUser, 0, block);
  return firstUser;
}

/** CJK-aware fallback used only if the real tokenizer fails to load. */
function heuristicTokens(text: string): number {
  const cjk = (text.match(/[　-鿿぀-ヿ＀-￯]/g) ?? []).length;
  const other = text.length - cjk;
  return Math.ceil(cjk * 1.5 + other * 0.25);
}

/** Token count for a string using a real BPE tokenizer (gpt-tokenizer,
 * o200k_base). Falls back to a CJK-aware heuristic if the library is unavailable.
 * The CLI's generator layer captures real usage but the ACP layer never surfaces
 * it (PromptResponse carries only stopReason, probed CLI 0.5.19 bundle), so the
 * host estimates consumption from the transcript itself. */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  try {
    return gptCountTokens(text);
  } catch {
    return heuristicTokens(text);
  }
}

/**
 * 分块估算 token 数，块与块之间把事件循环让出去。
 *
 * `estimateTokens` 是一次**同步**的 BPE 调用：几十万字符的文本能吃掉几百
 * 毫秒 —— 放在扩展宿主的事件循环里就是一次可见的卡顿（面板无响应、快捷键
 * 延迟、webview 消息排队）。这里按块估算，每块之间让出一次事件循环：单次
 * 同步占用被压到几毫秒量级，总耗时不变但不再独占事件循环。
 *
 * 边界处避免切断代理对（UTF-16 的高低 surrogate）：切在一个代理对中间会
 * 让分词器看到半个字符。
 */
export async function estimateTokensChunked(
  text: string,
  chunkChars = 8000,
): Promise<number> {
  if (!text) return 0;
  let total = 0;
  let index = 0;
  while (index < text.length) {
    let end = Math.min(index + chunkChars, text.length);
    // 别把代理对切成两半。
    const code = text.charCodeAt(end - 1);
    if (end < text.length && code >= 0xd800 && code <= 0xdbff) end += 1;
    total += estimateTokens(text.slice(index, end));
    index = end;
    if (index < text.length) await yieldToEventLoop();
  }
  return total;
}

/** 让出一次事件循环（宏任务）：I/O 回调与其它定时器有机会先跑。 */
function yieldToEventLoop(): Promise<void> {
  return new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, 0);
    if (typeof timer.unref === "function") timer.unref();
  });
}

/**
 * Estimated context tokens ONE MCP server injects into the model context.
 * The CLI's generator turns every MCP tool into a function declaration
 * (`{name, description, parametersJsonSchema}` — bundle: `bAo` builds
 * `functionDeclarations` from the tool registry, and the whole set is set as
 * `contents[].functionDeclarations` on every request), so the server's real
 * cost is the serialized JSON of its tool declarations. Prompts are NOT
 * counted: the registry exposes them on demand (getPromptsByServer), they
 * never ride in the request's tool block. `schemaOmitted` tools (loader
 * frame-cap degradation) keep name+description only — an honest floor.
 * Same o200k_base tokenizer as the occupancy bar, so the two numbers stay
 * comparable.
 */
export function estimateMcpContextTokens(tools: McpToolView[]): number {
  let total = 0;
  for (const tool of tools) {
    const declaration = {
      name: tool.name,
      ...(tool.description ? { description: tool.description } : {}),
      ...(tool.schemaOmitted || tool.schema === undefined ? {} : { parameters: tool.schema }),
    };
    total += estimateTokens(JSON.stringify(declaration));
  }
  return total;
}

/** Flatten a block's human-readable text for token estimation. Compression
 * blocks are skipped — their summary is a derivative of already-counted content
 * and would double-count. */
function blockText(block: Block): string {
  switch (block.kind) {
    case "text":
    case "thought":
    case "user":
      return block.text;
    case "tool":
      return `${block.title}\n${block.output}${block.diff?.newText ?? ""}`;
    case "plan":
      return block.entries.map((e) => e.content).join("\n");
    case "subagent":
      return block.entries.map(blockText).join("\n");
    case "compression":
      return "";
    case "injected":
      // Fixed prefill (system prompt / memory / tool declarations), not
      // conversation content: it is counted ONCE as a prefill term OUTSIDE the
      // compression fold (see injectedPrefillTokens). Counting it here would
      // drop it at a `/compress` boundary and double count it in the
      // authoritative delta.
      return "";
  }
}

/**
 * Fixed per-request prefill the model carries: the CLI's assembled system
 * instruction (built-in template + our override template + the joined
 * hierarchical memory + the project context files + the expanded knowledge
 * docs) and every connected MCP server's tool declarations. The
 * acp-context-report Mod hands the panel those bytes verbatim, so the card
 * measures them with the same o200k_base BPE the occupancy bar uses.
 *
 * Kept OUT of the compression fold on purpose: the system instruction and the
 * tool declarations ride on EVERY request, so `/compress` does not drop them.
 * The CLI's own post-compression `newTokenCount` is
 * `countTokens({model, contents})` (bundle: CompressManager.tryCompress —
 * contents only, no systemInstruction, no tools), so adding the prefill on
 * top of that floor does not double count.
 *
 * Host-side limit (honest by construction): the CLI's built-in tool
 * declarations and its environment part (cwd + directory listing) never reach
 * the ACP wire, so the estimate stays a LOWER bound; the kernel-reported path
 * (`lastRequestInputTokens`) contains the real total.
 */
function injectedPrefillTokens(block: Extract<Block, { kind: "injected" }>): number {
  if (block.tokens === undefined) {
    block.tokens = block.items.reduce((sum, item) => sum + estimateTokens(item.content), 0);
  }
  return block.tokens;
}

/**
 * P1 incremental token estimation: `tokens` caches a block's own token count
 * (written by the reducer when a block's content definitively changes, and
 * lazily for blocks without one), so each turn end only tokenizes the new
 * content instead of re-running BPE over the whole transcript (a 100k-token
 * session previously cost hundreds of ms of host CPU per turn). With
 * streaming appends accumulating incrementally and tool blocks recounting
 * only on real content changes, caches stay VALID throughout a turn — a
 * real-time usage refresh is then a pure integer fold over these caches.
 * SubAgent cards sum their entries' caches LIVE instead of caching the sum:
 * nested updates mutate entries in place (no invalidation hook reaches the
 * parent), and the fold is pure addition of already-cached values, so it is
 * cheap enough to recompute on every refresh with zero stale-cache risk.
 * The BPE sum-vs-whole boundary difference is acceptable for a usage ESTIMATE.
 */
function blockTokens(block: Block): number {
  if (block.kind === "compression") return 0;
  // The injected card's cost is a PREFILL term, not a transcript block: it is
  // folded separately (injectedPrefillTokens) so a compression boundary does
  // not drop it and the authoritative delta does not count it twice.
  if (block.kind === "injected") return 0;
  if (block.kind === "subagent") {
    let sum = 0;
    for (const e of block.entries) sum += blockTokens(e);
    block.tokens = sum;
    return sum;
  }
  if (block.tokens !== undefined) return block.tokens;
  const t = estimateTokens(blockText(block));
  block.tokens = t;
  return t;
}

/**
 * Recompute token sums only on the SubAgent ancestor chain owning `agentId`
 * (deepest first). A nested event mutates a single card's entries; the old
 * "refresh every top-level SubAgent" walk was O(all nested blocks) per
 * streamed frame. Sibling leaves keep their caches, so the fold is now
 * proportional to the affected branch. Falls back to the full walk when the
 * id cannot be located, so an exotic caller never leaves a stale ancestor sum.
 */
function refreshSubAgentTokens(state: SessionState, agentId: string): void {
  const refreshChain = (blocks: Block[]): boolean => {
    for (const block of blocks) {
      if (block.kind !== "subagent") continue;
      if (block.agentId === agentId || block.taskToolCallId === agentId) {
        blockTokens(block);
        return true;
      }
      if (refreshChain(block.entries)) {
        blockTokens(block);
        return true;
      }
    }
    return false;
  };
  if (!refreshChain(state.blocks)) {
    for (const block of state.blocks) if (block.kind === "subagent") blockTokens(block);
  }
}

/** Invalidate (recompute in place) a block's token cache after the reducer
 * mutated its content. Only called from definitive change points — streaming
 * tail growth is coalesced by the store and cached lazily at turn end. */
function recountBlockTokens(block: Block): void {
  if (block.kind === "injected") {
    // The injected bodies are immutable once the card is minted — keep the
    // measured prefill total instead of zeroing it (blockText() is "" for
    // this kind, so the generic path would wipe the prefill accounting).
    injectedPrefillTokens(block);
    return;
  }
  block.tokens = block.kind === "compression" ? 0 : estimateTokens(blockText(block));
}

/** Estimate cumulative token usage of the whole transcript. The CLI is frozen
 * and reports no usage, so the host estimates from the rendered blocks. Reads
 * each block's token cache (establishing it lazily); only blocks without a
 * valid cache trigger a fresh tokenize. An empty transcript yields a zeroed
 * object (not null) so the UI chip shows from the first paint.
 *
 * Compression-aware: `/compress` discards everything before the compression
 * point — the model carries only the summary onward — so counting the discarded
 * blocks forever would make the context counter grow *through* a compression
 * instead of dropping to the compressed context. The last COMPLETED compression
 * card (it carries `newTokenCount`, the CLI's authoritative post-compression
 * context size, summary included) marks the fold boundary: blocks before it are
 * folded into that number, and only blocks after it are counted normally (a
 * still-pending card contributes 0). Transcripts without a completed
 * compression fold exactly as before.
 *
 * Prefill: the fixed per-request overhead (system prompt / memory / tool
 * declarations) is added OUTSIDE the fold — the model carries it on every
 * request, so a `/compress` does not drop it, and the CLI's post-compression
 * `newTokenCount` does not include it (bundle: countTokens takes `contents`
 * only — no systemInstruction, no tools). It counts as INPUT (it is prompt
 * text the model reads), and it is reported separately as `prefillTokens` so
 * the UI can tell "the model reads 40K of fixed instructions" apart from
 * "the conversation grew to 40K". */
export function estimateSessionUsage(blocks: Block[]): SessionUsageUi {
  let inputTokens = 0;
  let outputTokens = 0;
  // P0-6 hover breakdown (kind-classified sums over the SAME fold window).
  const breakdown: UsageBreakdownUi = { user: 0, assistant: 0, tool: 0, thought: 0, prefill: 0 };
  // Fold boundary: index AFTER the last completed compression card. Blocks
  // below it are no longer in the model's context.
  let foldStart = 0;
  let contextFloor = 0;
  for (let i = blocks.length - 1; i >= 0; i--) {
    const b = blocks[i]!;
    if (b.kind === "compression" && typeof b.newTokenCount === "number") {
      foldStart = i + 1;
      contextFloor = b.newTokenCount;
      break;
    }
  }
  for (let i = foldStart; i < blocks.length; i++) {
    const b = blocks[i]!;
    const t = blockTokens(b);
    if (t === 0) continue;
    // User prompts and tool I/O are context the model consumes (input); agent
    // text/thought/plan/subagent output is generation (output).
    if (b.kind === "user" || b.kind === "tool") inputTokens += t;
    else outputTokens += t;
    if (b.kind === "user") breakdown.user += t;
    else if (b.kind === "tool") breakdown.tool += t;
    else if (b.kind === "thought") breakdown.thought += t;
    else breakdown.assistant += t; // text / plan / subagent (nested kinds not split)
  }
  // Fixed prefill — outside the fold, counted once (the injected card is a
  // single block; the first one wins so a legacy transcript with two cards
  // cannot inflate the number).
  let prefillTokens = 0;
  for (const b of blocks) {
    if (b.kind !== "injected") continue;
    prefillTokens = injectedPrefillTokens(b);
    break;
  }
  inputTokens += prefillTokens;
  breakdown.prefill = prefillTokens;
  inputTokens += contextFloor;
  const totalTokens = inputTokens + outputTokens;
  return {
    inputTokens,
    outputTokens,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    totalTokens,
    // Post-fold context occupancy — what the model actually carries (the
    // same number the overflow gate fights against), not cumulative burn.
    contextUsed: totalTokens,
    prefillTokens,
    breakdown,
    // U1 provenance (descriptive only — no number is recomputed from it).
    // This whole path is a host BPE estimate; the sole CLI-derived term is a
    // completed compression card's `newTokenCount` folded above, and that is
    // a LOWER bound (contents only, no system instruction / tool schemas), so
    // occupancy is honestly labelled `lower-bound` when such a floor exists
    // and a plain `transcript-estimate` otherwise. The input/output split is
    // ALWAYS an estimate: the ACP wire carries no split (probed CLI 0.5.19).
    sources: {
      contextUsed: contextFloor > 0 ? "lower-bound" : "transcript-estimate",
      split: "transcript-estimate",
    },
    capturedAt: Date.now(),
  };
}

/**
 * Force-close SubAgent cards still non-terminal when a turn ends. The
 * strategy-2 interval only closes on the spawning `task` call's terminal
 * update — when the CLI is killed mid-task (or the turn otherwise dies),
 * that update never arrives and the zombie interval would swallow EVERY
 * subsequent top-level event into the card. A finished turn can no longer
 * produce nested events, so any still-open card is provably dead: mark it
 * failed. Returns the lowest closed card index (for the blockPatch anchor),
 * or null when nothing changed.
 */
export function closeOpenSubAgents(blocks: Block[], now = Date.now()): number | null {
  let mutatedFrom: number | null = null;
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i]!;
    if (block.kind !== "subagent") continue;
    const nested = closeOpenSubAgents(block.entries, now);
    const active = block.status === "pending" || block.status === "in_progress";
    if (active) {
      block.status = "failed";
      // No fabricated duration for old transcripts without a start time.
      if (block.startedAt !== undefined) block.completedAt ??= now;
    }
    if ((active || nested !== null) && mutatedFrom === null) mutatedFrom = i;
  }
  return mutatedFrom;
}

/**
 * Tools the CLI settles SUCCESSFULLY but never closes with a terminal
 * `tool_call_update` — the turn-end zombie close must mark them completed,
 * not failed.
 *
 * Wire behavior (probed, CLI 0.5.19 fork snapshot
 * `vendor/iflow-fork/bundle/iflow.js`, `AcpSession.runTool`):
 *   `if (t.name === "ask_user_question") return { response: await this.handleAskUserQuestion(...) }`
 * — an early return that sits BEFORE the in_progress / completed / failed
 * `sendUpdate` pair, so the CLI emits NO terminal frame for this call. The
 * only frame it emits is the `tool_call(pending)` stamped when the model's
 * functionCall chunk streams (`AcpSession.prompt`: `D && w.id &&
 * sendUpdate({sessionUpdate:"tool_call",…,status:"pending"})`).
 * `handleAskUserQuestion` awaits the `_iflow/user/questions` answer and
 * returns `{ success: true, output: "User has answered your questions: …" }`
 * — the call SETTLED SUCCESSFULLY, so stamping 「× 失败」 on it would be a lie.
 *
 * Why the reducer is the only layer that can fix it: the `_iflow/user/questions`
 * request carries only `sessionId` + `questions` and NO toolCallId
 * (`gso.parse({sessionId:this.id,questions:t.questions||[]})`), so the host
 * cannot correlate a question card with its tool block.
 */
const SUCCESS_SETTLED_TOOL_NAMES = new Set(["ask_user_question"]);
function isSuccessSettledTool(name: string | undefined): boolean {
  if (!name) return false;
  return SUCCESS_SETTLED_TOOL_NAMES.has(name.trim().toLowerCase());
}

/**
 * Turn-end zombie close for TOOL cards — the tool-block analogue of
 * closeOpenSubAgents above. The CLI stamps `tool_call(pending)` the moment the
 * model's functionCall chunk streams (bundle, CLI 0.5.19 fork: stream path
 * `D && R.id && sendUpdate({sessionUpdate:"tool_call",…,status:"pending"})`),
 * but several settle paths answer the call WITHOUT any terminal
 * `tool_call_update`: rejection of non-readonly tools in the CLI's internal
 * plan mode (legacy sessions / external settings — the panel no longer exposes
 * it; `return u(new Error("Cannot execute … in PLAN mode"))` before the
 * in_progress/completed sendUpdate pair), `exit_plan_mode` itself
 * (handleExitPlanMode returns a functionResponse, never a sendUpdate),
 * tool-not-found, smart-approval failure, and user-cancelled approvals
 * (`case Cancel: return u(…)` inside the try, missing the failed-update catch).
 * The panel then kept those cards parked at 等待执行 forever after the plan
 * was approved (user report 2026-10-20, screenshot: 替换内容 + 工具操作 chips
 * still pending under a completed turn). All of a turn's function calls are
 * settled before `prompt` returns, so at turn end a still-open tool block is
 * provably dead — every uncovered path answered the call with an error
 * functionResponse, so marking it failed is honest (same discipline as the
 * zombie SubAgent cards above).
 *
 * ONE uncovered path is NOT an error path: `ask_user_question` settles with a
 * SUCCESS functionResponse and never sends a terminal frame (see
 * {@link isSuccessSettledTool}), so it closes as completed — otherwise the
 * question tool card of a question the user JUST answered ends up stamped
 * 「× 失败」 (user report 2026-11-21: the 工具操作 card flipped to 失败 right
 * after the answer was submitted).
 */
export function closeOpenToolBlocks(blocks: Block[], now = Date.now()): number | null {
  let mutatedFrom: number | null = null;
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i]!;
    if (block.kind === "subagent") {
      // Nested tool entries die with the turn too — a killed agent's in-flight
      // call would otherwise keep its 等待执行 chip inside the closed card.
      const nested = closeOpenToolBlocks(block.entries, now);
      if (nested !== null && mutatedFrom === null) mutatedFrom = i;
      continue;
    }
    if (block.kind !== "tool") continue;
    if (block.status === "pending" || block.status === "in_progress") {
      // A call the CLI settled successfully but never closed on the wire
      // (ask_user_question) is completed, not failed — see
      // {@link isSuccessSettledTool}.
      block.status = isSuccessSettledTool(block.toolName) ? "completed" : "failed";
      if (block.startedAt !== undefined) block.completedAt ??= now;
      if (mutatedFrom === null) mutatedFrom = i;
    }
  }
  return mutatedFrom;
}

/** Host validation for the per-card stop (`_iflow/agent/cancel`, Mod-gated). */
export function canStopSubAgent(state: SessionState, sessionId: string, agentId: string): boolean {
  if (!sessionId || state.sessionId !== sessionId || state.status !== "streaming" || state.initializing || state.replaying) return false;
  const target = findSubAgentRef(state.blocks, agentId)?.block;
  return !!target && (target.status === "pending" || target.status === "in_progress");
}

/**
 * Optimistic confirmation of a per-agent stop: called when the CLI answered
 * `_iflow/agent/cancel` with `{stopped:true}`. The CLI adapter emits
 * AGENT_FAILED for an aborted agent (it fires before the abort check), so we
 * align `status` with the terminal state the wire will reach and set the
 * `stopped` flag that drives the "已停止" chip instead of "失败". The agent's
 * own catch returns a graceful interrupted result, so the parent turn keeps
 * running — only this card (and its nested cards) is closed here.
 */
export function markSubAgentStopped(state: SessionState, agentId: string, now = Date.now()): number | null {
  const ref = findSubAgentRef(state.blocks, agentId);
  if (!ref) return null;
  // Descendants abort with the merged signal (their parent's agent signal is
  // the loop signal), and the adapter reports each of them as AGENT_FAILED —
  // mark the whole subtree stopped, not just the requested card.
  const closeStopped = (blocks: Block[]): void => {
    for (const block of blocks) {
      if (block.kind !== "subagent") continue;
      block.stopped = true;
      if (block.status !== "completed" && block.status !== "failed") {
        block.status = "failed";
        if (block.startedAt !== undefined) block.completedAt ??= now;
      }
      closeStopped(block.entries);
    }
  };
  closeStopped([ref.block]);
  // Only the stopped card's chain changed (status/stopped are not token text);
  // siblings keep their caches.
  refreshSubAgentTokens(state, agentId);
  return findSubAgentIndex(state.blocks, agentId);
}

export function completePrompt(
  state: SessionState,
  stopReason: StopReason,
  usageCtx?: UsageContext | null,
  turnUsage?: TurnUsageReport | null,
): number | null {
  // Authoritative occupancy (acp-usage-report-refactor Mod): the turn's FINAL
  // request input = the context the model carried at turn end. Stamped before
  // the refresh so the overlay lands in the same snapshot; anchored to the
  // current block count — later blocks are the ONLY thing that context gained
  // since, so they add onto the anchor rather than throwing it away (a whole-
  // transcript re-fold drifts 2x in agent-heavy sessions: SubAgent internals
  // never re-enter the parent window and the fixed system prompt / tool-schema
  // overhead is absent). `completionTokens` is that request's own output: the
  // CLI appends it to history, so it replays into the NEXT request's prompt.
  // Without a report (Mod missing, gateway swallowed include_usage, cancelled
  // turn), nothing changes and the host keeps estimating from the transcript.
  if (turnUsage && typeof turnUsage.lastRequestInputTokens === "number" && turnUsage.lastRequestInputTokens > 0) {
    state.usageReport = {
      lastRequestInputTokens: turnUsage.lastRequestInputTokens,
      atBlockCount: state.blocks.length,
      ...(typeof turnUsage.cachedReadTokens === "number" && turnUsage.cachedReadTokens > 0
        ? { cachedReadTokens: turnUsage.cachedReadTokens }
        : {}),
      ...(typeof turnUsage.completionTokens === "number" && turnUsage.completionTokens > 0
        ? { completionTokens: turnUsage.completionTokens }
        : {}),
    };
  }
  refreshSessionUsage(state, usageCtx);
  const closedSubagents = closeOpenSubAgents(state.blocks);
  const closedTools = closeOpenToolBlocks(state.blocks);
  const closedFrom =
    closedSubagents === null
      ? closedTools
      : closedTools === null
        ? closedSubagents
        : Math.min(closedSubagents, closedTools);
  state.stopReason = stopReason;
  state.status = "idle";
  // Turn over ⇒ no `/compress` in flight (belt-and-braces alongside the
  // promptWithRetry finally clear; the flag must never strand the next turn).
  state.compressing = false;
  return closedFrom;
}

/**
 * Host-resolved context for the usage enrichments (P0-6 bar + P1-6 cost).
 * The host owns the resolution (settings + active model); the reducer stays
 * pure and merely stamps the numbers onto the estimate.
 */
export interface UsageContext {
  /** Resolved model context window (null = the host has no authority for this
   * model — no tier of the five-tier chain landed a number). The value comes
   * from the SAME resolver that produces the window pushed to the CLI
   * (`resolveContextWindowAuthority`), so the bar and the CLI can never
   * disagree about a model's window. */
  contextWindow: number | null;
  /** True when the window is the conservative fallback (UI labels 估算).
   * Since 2026-11-22 the host never produces a guessed window (the bar and
   * the CLI share one resolver that returns "no authority" instead), so this
   * stays false; the field is kept so older hosts' snapshots stay valid. */
  estimated: boolean;
  /** Unit price per million tokens (null = no price known → no cost shown). */
  costPrice: { input: number; output: number } | null;
  /** U1 provenance — source of `contextWindow` (user / profile / settings /
   * builtin-table / ai-supplement). Null/omitted means no attributable number
   * (null model id, or no tier landed a value); the reducer must not stamp a
   * source in that case. The panel computes this in the same place as
   * `contextWindow` (its resolver calls resolveContextWindowAuthority) so
   * value and label never drift. */
  windowSource?: ModelMetadataSource | null;
  /** U1 provenance — source of the unit price behind `estimatedCost`.
   * Null/omitted when resolveCost found no price (cost has no fallback), so
   * the reducer leaves `sources.cost` absent rather than fabricate one. */
  costSource?: ModelMetadataSource | null;
  /** Host capture time of this provenance snapshot (epoch ms). */
  capturedAt?: number;
  /** Citation URL for an ai-supplement figure (from MetadataSource.url). */
  sourceUrl?: string;
}

/**
 * Recompute `state.usage` in place for a real-time refresh mid-turn. Cheap by
 * design: every block's token cache stays valid during streaming (appends
 * accumulate, tool blocks recount only on content changes), so this is an
 * integer fold — no tokenizer call unless a legacy block lacks a cache.
 * Reference-stable: when the numbers are unchanged the existing object is
 * kept, so the webview's zustand selector (Object.is) skips re-rendering the
 * usage chip on refreshes where nothing moved.
 */
export function refreshSessionUsage(state: SessionState, usageCtx?: UsageContext | null): void {
  const next = estimateSessionUsage(state.blocks);
  // Authoritative occupancy overlay (acp-usage-report-refactor Mod): the last
  // reported turn's FINAL request input IS the model's carried context at that
  // moment. The anchor survives a moving transcript — blocks appended AFTER it
  // are the only thing that context gained since, so they add onto it (a
  // whole-transcript re-fold instead drifts ~2x on agent-heavy sessions:
  // SubAgent internals never re-enter the parent window, and the fixed
  // system-prompt/tool-schema overhead is absent). `completionTokens` is that
  // request's own output: the CLI appends it to history, so it replays into
  // the NEXT request's prompt as prefill — the anchor's block count already
  // includes the blocks carrying that text, so it is not double counted here.
  // A completed compression card INSIDE the delta range supersedes the anchor
  // outright: the fold's floor is the CLI's own newTokenCount (still
  // authoritative). Residual bias: a SubAgent card streaming INSIDE the delta
  // range counts its internals; the next turn-end report re-anchors and erases
  // it.
  //
  // Prefill: `lastRequestInputTokens` IS the whole request input — system
  // prompt, tool schemas, history and this turn's tool I/O — so the fixed
  // prefill is ALREADY inside it and must not be added again. The delta sums
  // `blockTokens`, which returns 0 for the injected card, so the prefill is
  // never counted twice here either. `next.prefillTokens` still reports the
  // measured prefill for the breakdown, in both paths.
  const report = state.usageReport;
  if (report && report.lastRequestInputTokens > 0 && report.atBlockCount <= state.blocks.length) {
    let delta = 0;
    let superseded = false;
    for (let i = report.atBlockCount; i < state.blocks.length; i++) {
      const b = state.blocks[i]!;
      if (b.kind === "compression" && typeof b.newTokenCount === "number") {
        superseded = true;
        break;
      }
      delta += blockTokens(b);
    }
    if (!superseded) {
      next.contextUsed = report.lastRequestInputTokens + (report.completionTokens ?? 0) + delta;
      // The number stays CLI-sourced while nothing had to be estimated onto it.
      next.usageAuthoritative = delta === 0;
      // U1 provenance kept in lockstep with `usageAuthoritative`: a genuinely
      // kernel-anchored occupancy (no estimated delta folded on) is
      // `kernel-report`; once streamed blocks were added the number is part
      // estimate, so never label it authoritative just because an anchor
      // exists. The split is untouched by this overlay — it stays the host
      // estimate stamped by `estimateSessionUsage`.
      if (next.sources) {
        next.sources.contextUsed = next.usageAuthoritative ? "kernel-report" : "transcript-estimate";
      }
      next.capturedAt = Date.now();
      if (report.cachedReadTokens !== undefined) {
        // Already INSIDE lastRequestInputTokens — surfaced for the cost split,
        // never added to occupancy again (the fork's own saveUsageMetadata
        // does add it, which double-counts for cache-folding gateways).
        next.cacheReadTokens = Math.min(report.cachedReadTokens, report.lastRequestInputTokens);
      }
    }
  }
  if (usageCtx) {
    next.contextWindow = usageCtx.contextWindow;
    next.estimated = usageCtx.estimated;
    next.estimatedCost = estimateCost(next, usageCtx.costPrice);
    // U1 provenance (T-8 window/cost + T-9 ai-supplement): stamp the labels
    // the panel resolver produced IN THE SAME EXPRESSION as the numbers above,
    // so a value and its source can never drift apart. `estimateSessionUsage`
    // already filled `contextUsed`/`split` (T-5) and the kernel overlay above
    // refined `contextUsed` — spread those through untouched. A null source
    // (no model / no price) is deliberately NOT written: the field stays
    // absent rather than claim a fabricated provenance.
    if (usageCtx.windowSource != null || usageCtx.costSource != null) {
      next.sources = {
        ...next.sources,
        ...(usageCtx.windowSource != null ? { window: usageCtx.windowSource } : {}),
        ...(usageCtx.costSource != null ? { cost: usageCtx.costSource } : {}),
      };
    }
    if (usageCtx.capturedAt !== undefined) next.capturedAt = usageCtx.capturedAt;
    if (usageCtx.sourceUrl !== undefined) next.sourceUrl = usageCtx.sourceUrl;
  }
  const prev = state.usage;
  if (
    prev &&
    prev.inputTokens === next.inputTokens &&
    prev.outputTokens === next.outputTokens &&
    prev.cacheReadTokens === next.cacheReadTokens &&
    prev.contextUsed === next.contextUsed &&
    prev.prefillTokens === next.prefillTokens &&
    prev.usageAuthoritative === next.usageAuthoritative &&
    // Provenance is derived from the same inputs, but compare it explicitly so
    // a label flip can never be swallowed by the stable-reference shortcut.
    // `capturedAt` is intentionally NOT compared: it refreshes only when a
    // real number/source change adopts the fresh object, keeping no-op
    // refreshes (500ms cadence mid-stream) reference-stable.
    prev.sources?.contextUsed === next.sources?.contextUsed &&
    prev.sources?.split === next.sources?.split &&
    // Provenance labels are compared too: a user→ai-supplement relabel (or a
    // citation appearing) must break reference stability even when every
    // number is unchanged, otherwise the webview would never see the new tag.
    prev.sources?.window === next.sources?.window &&
    prev.sources?.cost === next.sources?.cost &&
    prev.sourceUrl === next.sourceUrl &&
    prev.contextWindow === next.contextWindow &&
    prev.estimated === next.estimated &&
    prev.estimatedCost === next.estimatedCost
  ) {
    return;
  }
  state.usage = next;
}

export function setMeta(
  state: SessionState,
  meta: {
    sessionId?: string | null;
    modes?: SessionState["modes"];
    models?: ModelInfoUi[];
    currentModelId?: string | null;
    thinkLevel?: SessionState["thinkLevel"];
    commands?: SlashCommand[];
    skills?: SessionState["skills"];
  },
): void {
  if (meta.sessionId !== undefined) state.sessionId = meta.sessionId;
  // Plan mode 已移除（2026-11-18）：CLI 仍会上报 plan，但面板不再提供它。
  // 每次写入 modes 都归一一次，旧会话 / 外部 settings 的 plan 值不会回流。
  if (meta.modes !== undefined) {
    let modes = meta.modes;
    // A mode change may have arrived before `_meta.modes` (see the
    // current_mode_update branch). Apply it on top of the incoming list so a
    // stale meta id cannot revert the user's last choice.
    if (modes && state.pendingModeId != null) {
      modes = { ...modes, currentModeId: state.pendingModeId };
      state.pendingModeId = null;
    }
    state.modes = withoutPlanModes(modes);
  }
  if (meta.models !== undefined) state.models = meta.models;
  if (meta.currentModelId !== undefined) state.currentModelId = meta.currentModelId;
  if (meta.thinkLevel !== undefined) state.thinkLevel = meta.thinkLevel;
  if (meta.commands !== undefined) state.commands = meta.commands;
  if (meta.skills !== undefined) state.skills = meta.skills;
}

/**
 * Session-switcher label cap. Labels derive from free-form user prompts (or
 * transcript first-user-text), which can run hundreds of chars; without a
 * cap they overflow the topbar switcher (CSS truncate only works when the
 * layout constrains width) and bloat workspaceState. 48 chars ≈ the widest
 * the trigger can show before ellipsis in practice.
 */
export const SESSION_LABEL_MAX = 48;

/** Trim + hard-cap a label to SESSION_LABEL_MAX chars (ellipsis included). */
export function clampSessionLabel(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length <= SESSION_LABEL_MAX) return trimmed;
  return `${trimmed.slice(0, SESSION_LABEL_MAX - 1)}…`;
}

/**
 * Rename one session in the switcher index. Returns the original array when
 * the id is unknown or the label is unchanged, so callers can skip a persist.
 * Flags and timestamps are preserved — a rename is not activity.
 */
export function renameSessionSummary(
  sessions: readonly SessionSummaryUi[],
  sessionId: string,
  label: string,
): readonly SessionSummaryUi[] {
  const next = clampSessionLabel(label);
  if (!next) return sessions;
  const index = sessions.findIndex((s) => s.id === sessionId);
  const target = index >= 0 ? sessions[index] : undefined;
  if (!target || target.label === next) return sessions;
  const updated = [...sessions];
  updated[index] = { ...target, label: next };
  return updated;
}

/**
 * M4 P1-8: canonical switcher order — pinned first, then newest activity.
 * The host sorts before EVERY persist so the stored index and the rendered
 * list can never drift; archived entries keep their place here (the switcher
 * splits sections itself, the index stays one flat list).
 */
export function sortSessionSummaries(sessions: readonly SessionSummaryUi[]): SessionSummaryUi[] {
  return [...sessions].sort((a, b) => {
    if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
    return b.updatedAt - a.updatedAt;
  });
}

/**
 * Transcript-scoped fields, cleared together on every transcript reset
 * (new session, replay start). Single source of truth (review B3): the two
 * reset paths used to enumerate these by hand and drifted — beginReplay
 * missed `pendingQuestions`, so a question card from the outgoing session
 * survived into the restored transcript. Add new transcript-scoped fields
 * HERE, not at the call sites.
 */
function clearTranscriptFields(state: SessionState): void {
  state.blocks = [];
  state.pendingApproval = null;
  state.pendingQuestions = null;
  state.errorMessage = null;
  state.stopReason = null;
  // M3 P0-1: checkpoints are transcript-scoped (anchored to user-block ids);
  // a wholesale transcript swap invalidates the whole index projection.
  state.checkpoints = [];
  // Predicted next actions belong to the outgoing turn/session — a wholesale
  // transcript swap invalidates them exactly like the checkpoint projection.
  state.nextStepSuggestions = [];
  state.nextStepLoading = false;
  // The occupancy report anchor (atBlockCount) indexes the OUTGOING transcript —
  // after a replay the restored blocks renumber everything, so a carried-over
  // anchor would add the delta onto a foreign prompt count. The next turn end
  // re-reports from the restored session.
  state.usageReport = null;
}

export function newSessionState(state: SessionState): SessionState {
  const fresh = initialSessionState();
  // The connection survives a transcript reset — only markConnected/markError
  // may change the status. Resetting it here would flash the panel back to
  // "connecting" right after a successful connect.
  fresh.status = state.status;
  // Auth state (incl. the profile list) is connection-scoped too; clearing it
  // here would make the topbar profile dropdown vanish mid-session.
  fresh.auth = state.auth;
  fresh.modes = state.modes;
  fresh.commands = state.commands;
  fresh.models = state.models;
  fresh.currentModelId = state.currentModelId;
  fresh.thinkLevel = state.thinkLevel;
  // The recent-session list is workspace-scoped and must survive resets.
  fresh.sessions = state.sessions;
  fresh.activeSessionId = state.activeSessionId;
  // Super Agent board: the child-session projection is WORKSPACE-scoped, not
  // transcript-scoped — the children belong to the panel, not to the block
  // list being swapped. Dropping it here blanked the board on every session
  // switch and left it blank until the manager happened to emit again (which
  // never happens for a finished child) — so after a restart, restoring a
  // historical session showed no children at all. The manager re-publishes
  // the scoped projection right after the switch anyway.
  fresh.superSessions = state.superSessions;
  // QQ 远程任务看板同理是面板级、非转录级的投影：会话切换 / 恢复不能把它清空
  // （清空后要等下一次宿主写入才恢复，而终态任务不会再写）。
  fresh.qqTasks = state.qqTasks;
  // 多仓库协作：根集合投影同样是面板级的 —— 这里就在会话切换中途调用，
  // 丢掉它会让根选择器闪一下再回来。各会话建立路径（新建 / 恢复）随后用
  // 自己真实的 applied 覆盖它。
  fresh.workspaceRoots = state.workspaceRoots ?? null;
  fresh.replaying = state.replaying;
  // 新建会话流程的投影是「流程级」而非转录级：本函数就在该流程中途被调用
  // （清空转录），这里若丢掉它，加载态会在流程还没结束时闪回空闲、按钮重新
  // 可点。清空由 startNewSession 的 finally 统一负责。
  fresh.newSessionPhase = state.newSessionPhase ?? null;
  // Connection-scoped like status/auth: a restart does replaceState FIRST and
  // then markConnecting (which stamps the next epoch), so dropping the counter
  // here would restart every restart back to 1 and the splash could not tell
  // the second restart apart from the first (its timer would keep running).
  fresh.connectEpoch = state.connectEpoch;
  // Token usage is per-session; a new session starts from a zeroed counter
  // (the chip shows ↑0 ↓0 instead of hiding — the CLI does not yet report
  // usage, so the host's transcript estimate starts fresh here).
  fresh.usage = emptySessionUsage();
  // Idempotent on a fresh object — the point is that BOTH reset paths share
  // one transcript-field list (see clearTranscriptFields).
  clearTranscriptFields(fresh);
  return fresh;
}

/** Replace the recent-session list (M4 switcher, ordered newest-first). */
export function setSessions(state: SessionState, sessions: SessionSummaryUi[]): void {
  state.sessions = sessions;
}

/**
 * 多仓库协作：写入根子集投影。`null` 表示单根工作区 / 不适用（webview 不渲染
 * 选择器）。这是非 blocks 元数据，跟着 blockPatch 的 tail 通道走。
 */
export function setWorkspaceRoots(state: SessionState, value: SessionState["workspaceRoots"]): void {
  state.workspaceRoots = value ?? null;
}

/**
 * Begin history restore after `session/load`: the transcript is cleared and
 * incoming updates re-populate it; `endReplay` flips the flag back.
 * No placeholder block: the webview renders its own replay indicator while
 * `replaying` is true (a block would stream like assistant text and grow
 * copy icons).
 */
export function beginReplay(state: SessionState): void {
  clearTranscriptFields(state);
  state.replaying = true;
  state.status = "streaming";
}

export function endReplay(state: SessionState): void {
  state.replaying = false;
  state.status = "idle";
}

// --- silent host-driven `/compress` turns (no user block) ---------------------

/**
 * Open a host-driven `/compress` turn on an otherwise idle session (the
 * warning-pill 立即压缩 action and the turn-end proactive compress — the
 * overflow retry already streams from its original user prompt). Without a
 * status flip the whole turn runs inside `idle`: the webview's streaming
 * indicator never renders 正在压缩 and the busy lock lets a second prompt
 * race the compression (2026-10-14 report). No block is recorded, so the
 * patch stays tail-only.
 */
export function beginCompressTurn(state: SessionState): void {
  state.status = "streaming";
  state.compressing = true;
  state.stopReason = null;
  state.errorMessage = null;
}

/**
 * Failure-path counterpart of `beginCompressTurn` (the success path ends the
 * turn via `completePrompt` like any other turn). Only a still-streaming
 * session returns to idle — never stomp an errored or replaced state. The
 * flag clear is double insurance with `promptWithRetry`'s finally: the
 * indicator must never outlive the turn.
 */
export function endCompressTurn(state: SessionState): void {
  state.compressing = false;
  if (state.status === "streaming") state.status = "idle";
}

/**
 * 开启一个**不落用户气泡**的宿主驱动回合（Super Agent 的子会话汇报：
 * hidden prompt —— 智能体读得到，转录里没有用户块）。
 *
 * hidden 回合不写用户块，所以 `beginUserPrompt` 不会把状态翻成 streaming：
 * 那一轮在面板上就成了「无状态」—— 转录底部不显示「正在生成」浮动 pill、顶栏
 * 「新会话」也不禁用，用户点它会把在飞的汇报回合连同排队里的汇报一起废掉
 * （汇报丢失）。这里显式翻成 streaming：面板按「正在生成」渲染，忙碌锁生效，
 * 同一时刻也不会有第二个 prompt 交叠在同一个 ACP 会话上。
 *
 * 回合结束仍由 `completePrompt` 收尾（status 回到 idle）。
 */
export function beginHiddenTurn(state: SessionState): void {
  state.status = "streaming";
  state.stopReason = null;
  state.errorMessage = null;
}

// --- transcript restore (M4: CLI does not replay history on session/load) ----

/**
 * P4: assign stable ids to blocks that lack them — transcripts persisted
 * before block ids existed (legacy workspaceState map, files written by
 * earlier versions). Recurses into SubAgent entries. Mutates in place.
 * ALSO seeds the id counter past every id it sees: restored ids were minted
 * by a PREVIOUS extension-host lifetime, and the module counter restarts at
 * 0 on every host reload — without the seed the next minted id would collide
 * with a restored one (404 duplicate ids measured in a real transcript:
 * restored blocks up to `b4t` followed by fresh blocks restarting at `b1`).
 */
function seedBlockSeqPast(id: string | undefined): void {
  if (!id) return;
  const m = /^b([0-9a-z]+)$/.exec(id);
  const digits = m?.[1];
  if (!digits) return;
  let n = 0n;
  for (const digit of digits) n = n * 36n + BigInt(Number.parseInt(digit, 36));
  if (n > blockSeq) blockSeq = n;
}

export function backfillBlockIds(blocks: Block[]): void {
  for (const block of blocks) {
    // Seeding MUST happen even for blocks that already carry an id: the
    // counter only guarantees uniqueness against ids it has minted itself,
    // and restored ids come from a previous host lifetime.
    seedBlockSeqPast(block.id);
    if (!block.id) block.id = nextBlockId();
    // Pre-system-classification transcripts carry no `system` flag — re-derive
    // it so restored status lines still render as muted system notes. Only
    // when absent: an explicit value (host-written) is authoritative.
    if (block.kind === "text" && block.system === undefined) {
      block.system =
        isSystemStatusText(block.text) ||
        isInitIndexStatusText(block.text) ||
        LEGACY_RESOLUTION_NOTE.test(block.text) ||
        undefined;
    }
    if (block.kind === "text" && block.system === true && block.systemKind === undefined && isInitIndexStatusText(block.text)) {
      block.systemKind = "init-index";
    }
    if (block.kind === "subagent") backfillBlockIds(block.entries);
  }
}

/**
 * Re-mint EVERY id in a restored transcript before it enters the live block
 * array. Structural isolation (user directive): a new session must share
 * NOTHING with historical sessions — not even the id namespace. Restored ids
 * come from previous host lifetimes whose counters this process can never
 * know; rather than trusting them, each restored block gets a fresh id from
 * THIS host's counter (seeded past the originals by backfillBlockIds), so
 * live minting can never collide regardless of what any past lifetime
 * produced. The original ids stay untouched in the persisted file (lossless).
 * Recurses into SubAgent entries. Mutates in place; call after
 * backfillBlockIds (which seeds the counter past the old ids first).
 */
export function reassignBlockIds(blocks: Block[]): void {
  const collected: Block[] = [];
  const collect = (owner: Block[]): void => {
    for (const block of owner) {
      collected.push(block);
      if (block.kind === "subagent") collect(block.entries);
    }
  };
  collect(blocks);
  // Re-mint in original creation order, not tree order: a younger descendant
  // may precede an older root in the transcript tree. Stable sorting preserves
  // traversal order for duplicate legacy ids. If any id is unknown, the old
  // traversal fallback is the only order available without inventing history.
  if (collected.every((block) => stableBlockId(block.id))) {
    collected.sort((a, b) => compareBlockIds(a.id!, b.id!));
  }
  for (const block of collected) {
    seedBlockSeqPast(block.id);
  }
  for (const block of collected) block.id = nextBlockId();
}

/**
 * Restored transcripts: the CLI persists both the "正在压缩..." info line and
 * the completed compression entry verbatim. Drop the stale status line that
 * immediately precedes a completed compression card — render-only cleanup,
 * the on-disk session file is never modified. Other content in a merged
 * status block is preserved (see stripCompressionStartLines).
 */
function dropStaleCompressionStatusText(blocks: Block[]): void {
  for (let i = blocks.length - 1; i >= 1; i--) {
    const card = blocks[i]!;
    if (card.kind !== "compression" || card.isPending === true) continue;
    const status = blocks[i - 1]!;
    if (status.kind !== "text" || status.system !== true) continue;
    const remaining = stripCompressionStartLines(status.text);
    if (remaining === null) blocks.splice(i - 1, 1);
    else if (remaining !== status.text) {
      status.text = remaining;
      status.tokens = estimateTokens(remaining);
    }
  }
}

/**
 * Rebuild UI blocks from the CLI's persisted session file (NDJSON, one entry
 * per line: `{type:"user"|"assistant", message:{content}, isSidechain}`).
 * Tool results on user entries are noise; assistant `tool_use` becomes a
 * completed tool card. Sidechain entries (`isSidechain: true`, the SubAgent's
 * `task` turns) are grouped into one SubAgentBlock per sidechain run instead
 * of being dropped. Returns the first user text for the switcher label.
 */
export function parseTranscriptJsonl(text: string): { blocks: Block[]; firstUserText: string | null } {
  const blocks: Block[] = [];
  let firstUserText: string | null = null;
  // Current sidechain grouping state: entries arrive in run order, so all
  // consecutive isSidechain lines belong to one SubAgent execution.
  let sidechain: SubAgentBlock | null = null;
  const flushSidechain = (): void => {
    if (sidechain) {
      if (sidechain.status === "in_progress" || sidechain.status === "pending") {
        sidechain.status = "completed";
      }
      sidechain = null;
    }
  };

  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    let entry: {
      type?: string;
      isSidechain?: boolean;
      isCompactSummary?: boolean;
      compressionInfo?: {
        originalTokenCount?: unknown;
        newTokenCount?: unknown;
        summary?: unknown;
      };
      message?: { content?: unknown };
    };
    try {
      entry = JSON.parse(trimmed);
    } catch {
      continue; // torn write / partial line
    }

    const content = entry.message?.content;

    if (entry.isSidechain) {
      // C6 known limitation: consecutive isSidechain lines are treated as ONE
      // SubAgent run because the CLI (0.5.19) writes sidechain turns
      // sequentially. If a future CLI ever interleaves concurrent sidechains,
      // their entries would merge into one card — revisit with a proper
      // per-agent grouping key when that becomes observable.
      if (!sidechain) {
        sidechain = {
          kind: "subagent",
          agentId: `sidechain-${blocks.length}`,
          taskToolCallId: null,
          title: l10n.t("进程内子代理"),
          status: "in_progress",
          agentType: null,
          entries: [],
        };
        blocks.push(sidechain);
      }
      const current = sidechain;
      if (entry.type === "user" && typeof content === "string" && content.trim()) {
        current.entries.push({ kind: "text", text: content.trim() });
      }
      if (entry.type === "assistant" && Array.isArray(content)) {
        for (const block of content as Array<{
          type?: string;
          text?: string;
          id?: string;
          name?: string;
          input?: { description?: string; prompt?: string; command?: string } & Record<string, unknown>;
        }>) {
          if (block?.type === "text" && typeof block.text === "string" && block.text.trim()) {
            current.entries.push({ kind: "text", text: block.text });
          } else if (block?.type === "tool_use" && typeof block.id === "string") {
            // Todo tools unify into the TaskList card (see isTodoToolName):
            // todo_write renders as a plan block rebuilt from its raw input,
            // todo_read is dropped — same as the live reducer path.
            if (isTodoToolName(block.name)) {
              const entries = planEntriesFromTodoInput(block.input);
              if (entries) {
                upsertPlanEntries(current.entries, entries, () => ({ kind: "plan", entries }));
              }
              continue;
            }
            current.entries.push({
              kind: "tool",
              toolCallId: block.id,
              toolName: block.name ?? "",
              title: (block.input?.description as string) || block.name || "",
              toolKind: "other",
              status: "completed",
              output: "",
              input: formatToolInput(block.input),
              locations: [],
              diff: null,
            });
          }
        }
      }
      continue;
    }

    // A main-chain entry ends the current sidechain run.
    flushSidechain();

    // /compress (and auto-compression) records a user entry flagged
    // isCompactSummary carrying compressionInfo — render it as the same
    // collapsible card as live. Not a real user turn: must not set
    // firstUserText (the switcher label).
    if (entry.type === "user" && entry.isCompactSummary && entry.compressionInfo) {
      const info = entry.compressionInfo;
      const notice = l10n.t(
        "上下文已压缩：{0} → {1} tokens",
        String(info.originalTokenCount ?? "?"),
        String(info.newTokenCount ?? "?"),
      );
      const summary = typeof info.summary === "string" ? info.summary.trim() : "";
      blocks.push({
        kind: "compression",
        notice,
        summary: summary || null,
        newTokenCount: typeof info.newTokenCount === "number" ? info.newTokenCount : null,
      });
      continue;
    }

    if (entry.type === "user") {
      const texts: string[] = [];
      if (typeof content === "string") {
        texts.push(content);
      } else if (Array.isArray(content)) {
        for (const block of content as Array<{ type?: string; text?: string }>) {
          if (block?.type === "text" && typeof block.text === "string") texts.push(block.text);
          // tool_result entries are dropped: the tool card carries the output.
        }
      }
      const text = texts.join("\n").trim();
      if (!text) continue;
      if (firstUserText === null) firstUserText = text;
      blocks.push({ kind: "user", text });
      continue;
    }

    if (entry.type === "assistant" && Array.isArray(content)) {
      for (const block of content as Array<{
        type?: string;
        text?: string;
        id?: string;
        name?: string;
        input?: { description?: string; prompt?: string; command?: string } & Record<string, unknown>;
      }>) {
        if (block?.type === "text" && typeof block.text === "string" && block.text.trim()) {
          blocks.push({
            kind: "text",
            text: block.text,
            ...(isSystemStatusText(block.text) ? { system: true } : {}),
          });
        } else if (block?.type === "tool_use" && typeof block.id === "string") {
          // Todo tools unify into the TaskList card (see isTodoToolName):
          // todo_write renders as a plan block rebuilt from its raw input,
          // todo_read is dropped — same as the live reducer path.
          if (isTodoToolName(block.name)) {
            const entries = planEntriesFromTodoInput(block.input);
            if (entries) {
              upsertPlanEntries(blocks, entries, () => ({ kind: "plan", entries }));
            }
            continue;
          }
          // The SubAgent-spawning `task` call renders as a SubAgent card and
          // adopts the sidechain run that follows it, if any.
          if (block.name === "task") {
            const desc = block.input?.description || block.name || l10n.t("进程内子代理");
            const nextSidechain: SubAgentBlock = {
              kind: "subagent",
              agentId: block.id,
              taskToolCallId: block.id,
              title: desc,
              status: "completed",
              agentType: extractAgentType(desc),
              entries: [],
            };
            blocks.push(nextSidechain);
            sidechain = nextSidechain; // subsequent isSidechain lines merge in
            continue;
          }
          blocks.push({
            kind: "tool",
            toolCallId: block.id,
            toolName: block.name ?? "",
            title: (block.input?.description as string) || block.name || "",
            toolKind: "other",
            status: "completed",
            output: "",
            input: formatToolInput(block.input),
            locations: [],
            diff: null,
          });
        }
      }
    }
  }
  flushSidechain();
  // Drop CLI-persisted "正在压缩..." lines that precede a completed card —
  // the live reducer path already removes them; restore must agree.
  dropStaleCompressionStatusText(blocks);
  // P4: parsed blocks (user/text/tool/subagent across both chains) get their
  // stable ids here — one call instead of threading nextBlockId() through
  // every creation site above.
  backfillBlockIds(blocks);
  return { blocks, firstUserText };
}

// --- approval (session/request_permission) ----------------------------------

/** Legacy approval-slot setter kept for state-shape compatibility; the main
 * session no longer surfaces a tool-approval card. */
export function setPendingApproval(state: SessionState, approval: PendingApprovalUi): void {
  state.pendingApproval = approval;
}

/** Clear the card once answered (or timed out / cancelled host-side). */
export function clearPendingApproval(state: SessionState, id: string): boolean {
  if (state.pendingApproval?.id !== id) return false;
  state.pendingApproval = null;
  return true;
}

// --- approval resolution notes -----------------------------------------------
/**
 * Append a resolution note below the approval so the transcript records what
 * the user chose (the card itself is transient).
 */
export function appendApprovalResolution(state: SessionState, toolName: string, resolution: string): number {
  const label = toolName || "tool";
  state.blocks.push({
    kind: "text",
    id: nextBlockId(),
    text: `*${label} — ${resolution}*`,
    system: true,
  });
  return state.blocks.length - 1;
}

// --- host-authored muted status lines ---------------------------------------
/**
 * Append a host status line (init-index progress / completion / failure) as a
 * `system: true` TextBlock. The webview already renders these as muted notes
 * without avatar or copy/regenerate actions (the compression-chatter path),
 * so progress rides the normal blockPatch tail channel — no new wire message,
 * no new webview component. Callers throttle: one line per emitted event.
 */
export function appendSystemStatus(state: SessionState, text: string, systemKind?: "init-index"): number {
  state.blocks.push({
    kind: "text",
    id: nextBlockId(),
    text,
    system: true,
    ...(systemKind ? { systemKind } : {}),
  });
  return state.blocks.length - 1;
}

// --- session-update drop guard (pure; unit-tested) ---------------------------

/**
 * Decide whether one `session/update` notification must be dropped before it
 * reaches the reducer. Pure so the guard chain is unit-testable — the leak it
 * guards against (an abandoned turn's trailing chunks repopulating a freshly
 * cleared transcript) was user-reported twice before this became a function.
 *
 * Rules:
 * - `resetting` (the 新会话 window between replaceState and sessionStarted):
 *   drop everything not addressed to the store's own session — including
 *   updates that carry NO sessionId, which is exactly how the abandoned
 *   turn's stragglers got through the earlier id-only guards.
 * - Restore window: the replay legitimately repopulates the cleared
 *   transcript, but ONLY updates tagged with the session being restored (or
 *   untagged replayed turns) pass — an abandoned turn streaming on a foreign
 *   session must not ride the exemption.
 * - Unattributable (no sessionId): the real CLI stamps sessionId on EVERY
 *   session/update (wire fixture 2026-09-05, CLI 0.5.19 — 3/3), so a
 *   sessionId-less update cannot be tied to any session. Accept it only when
 *   a turn is verifiably in flight on the store's own session; during
 *   resets, restore setup, or an idle session it is dropped.
 * - SubAgent adapter events (update carries `agentId`): CLI 0.5.19 pushes
 *   these from a SEPARATE adapter whose sessionId is the hard-coded sentinel
 *   "default-session" (verified in the bundle: the factory never passes the
 *   real id), so they are foreign-addressed by construction yet belong to the
 *   turn currently running on the store's own session. Gate them like
 *   sessionId-less updates — accept only while a turn is verifiably streaming
 *   on the own session; drop otherwise. An agentId event addressed to the own
 *   session (a future CLI stamping the real id) is already attributable and
 *   skips the gate. (Regression: the 2026-09-11 cross-session guard dropped
 *   every one of them — subagent cards lost all nested progress.)
 */
export function dropSessionUpdate(args: {
  sessionId: string | null | undefined;
  storeSessionId: string | null;
  status: SessionState["status"];
  restoring: boolean;
  resetting: boolean;
  /** The session being restored; during the restore window only updates
   * tagged with this id (or untagged replayed turns) legitimately pass. */
  restoringSessionId?: string | null;
  /** update.agentId — marks a SubAgent adapter event (see rules above). */
  agentId?: string | null;
}): boolean {
  const { sessionId, storeSessionId, status, restoring, resetting, agentId } = args;
  if (resetting && sessionId !== storeSessionId) return true;
  if (restoring) {
    // Restore window: the replay legitimately repopulates the cleared
    // transcript, but ONLY for the session being restored — an abandoned turn
    // still streaming on a foreign session must not ride the exemption.
    // SubAgent adapter events (sentinel sessionId) drop here too: a restore
    // replays history, it never streams a live subagent.
    if (sessionId && sessionId !== (args.restoringSessionId ?? null)) return true;
    return false;
  }
  const foreign = sessionId !== null && sessionId !== undefined && sessionId !== storeSessionId;
  // SubAgent adapter events are foreign BY CONSTRUCTION (sentinel sessionId)
  // yet belong to the turn in flight on the own session: attribute them like
  // sessionId-less updates — streaming on the own session or drop. An agentId
  // event addressed to the own session (a future CLI stamping the real id) is
  // already attributable and needs no gate — it falls through as a normal
  // own-session update.
  if (foreign && agentId) return storeSessionId === null || status !== "streaming";
  if (foreign) return true;
  if ((sessionId === null || sessionId === undefined) && !restoring) {
    if (resetting || storeSessionId === null || status !== "streaming") return true;
  }
  return false;
}

// --- user questions (_iflow/user_questions) ---------------------------------

/** Show the ask_user_question card. The WebView answers via `answerQuestions`. */
export function setPendingQuestions(state: SessionState, pending: PendingQuestionsUi): void {
  state.pendingQuestions = pending;
}

/** Clear the card once answered (or timed out / cancelled host-side). */
export function clearPendingQuestions(state: SessionState, id: string): boolean {
  if (state.pendingQuestions?.id !== id) return false;
  state.pendingQuestions = null;
  return true;
}

// --- profile-switch choice (extension-side dialog, no agent involvement) ----

/** Open the profile-switch choice dialog. The WebView answers via
 * `respondProfileSwitch` (keepSession: null = cancel the entire switch). */
export function setPendingProfileSwitch(state: SessionState, pending: PendingProfileSwitchUi): void {
  state.pendingProfileSwitch = pending;
}

/** Close the dialog once answered / cancelled host-side. */
export function clearPendingProfileSwitch(state: SessionState, id: string): boolean {
  if (state.pendingProfileSwitch?.id !== id) return false;
  state.pendingProfileSwitch = null;
  return true;
}

/** Mark a tool's diff as reverted (visual only; the file write happens host-side).
 * Returns the mutated block index, or null when no such tool block exists. */
export function markToolReverted(state: SessionState, toolCallId: string): number | null {
  for (let i = state.blocks.length - 1; i >= 0; i--) {
    const block = state.blocks[i]!;
    if (block.kind === "tool" && block.toolCallId === toolCallId) {
      // C4: `reverted` is orthogonal to `status` — the tool SUCCEEDED, its
      // change was undone. The old status="failed" leaked the failure into
      // SubAgent cards nesting the tool (refreshSubAgentStatus).
      block.reverted = true;
      const reverted = l10n.t("[已回退]");
      block.output = block.output ? `${block.output}\n${reverted}` : reverted;
      // P1: output changed — the token cache is stale.
      recountBlockTokens(block);
      return i;
    }
  }
  return null;
}

/**
 * M4 P0-2 — record committed per-hunk keep/revert decisions on a tool block
 * after the host wrote the replayed text to disk. `decisions` is the
 * index-aligned keep bitmap; `partial` marks that the file now holds neither
 * the diff's oldText nor its newText (distinct from whole-file `reverted`).
 * Returns the mutated top-level block index (SubAgent nesting included, same
 * walk as attachSynthesizedDiff) or null when no such tool block exists.
 */
export function markToolHunkDecisions(
  state: SessionState,
  toolCallId: string,
  decisions: readonly boolean[],
  partial: boolean,
): number | null {
  const found = findToolBlockTopLevel(state.blocks, toolCallId);
  if (!found) return null;
  found.block.hunkDecisions = [...decisions];
  found.block.partiallyReverted = partial;
  // No recount: decisions are UI metadata, the transcript text is
  // unchanged (the FILE changed, not the block).
  return found.index;
}

// --- delete a user message (truncate transcript + CLI history) ---------------

/**
 * Delete the user message with the given block id AND everything after it
 * (the user directive: deleting a prompt also removes the turn it produced).
 * Returns the truncation index (for the blockPatch `mutatedFrom` anchor) or
 * null when no user block carries that id. Recomputes the usage estimate —
 * the deleted blocks genuinely leave the context, and `refreshSessionUsage`
 * is reference-stable when the numbers happen to be unchanged.
 */
export function deleteUserMessageById(state: SessionState, blockId: string): number | null {
  const index = state.blocks.findIndex((b) => b.kind === "user" && b.id === blockId);
  if (index < 0) return null;
  state.blocks.splice(index);
  // The CLI chatHistory is truncated in lockstep — the model's context really
  // changed, so a reported occupancy is dead even if the block count happens
  // to land back on `atBlockCount` (the staleness anchor alone can't see this).
  state.usageReport = null;
  // The prediction described the deleted tail — retract it with the content.
  state.nextStepSuggestions = [];
  state.nextStepLoading = false;
  refreshSessionUsage(state);
  return index;
}

/** Text of a chatHistory entry's user turn, skipping whole system-reminder
 * parts (the CLI/adapter injects them around the typed text — measured in a
 * real `~/.iflow/acp/sessions/*.json`). Non-text parts are IGNORED, not
 * rejected: tool responses ride role:"user" with functionResponse parts (a
 * pure-response entry collapses to "" — never a deletion anchor) and an image
 * turn carries its typed text alongside an inlineData part (the old
 * all-or-nothing rule dropped the whole entry, mis-aligning image turns).
 * Returns null when nothing typed remains. */
function cliEntryUserText(entry: unknown): string | null {
  const e = entry as { role?: unknown; parts?: unknown } | null;
  if (!e || e.role !== "user" || !Array.isArray(e.parts)) return null;
  let text = "";
  for (const part of e.parts as Array<Record<string, unknown>>) {
    if (!part || typeof part.text !== "string") continue;
    const trimmed = part.text.trim();
    if (trimmed.startsWith("<system-reminder>") && trimmed.endsWith("</system-reminder>")) continue;
    text += part.text;
  }
  return stripEfficiencyBlock(text).replace(/\u200B/g, "").trim() || null;
}

/**
 * 从 CLI 记录的 user 轮末尾剥掉效率开关注入的档位块。
 *
 * 宿主在「档位变化」时往 prompt 末尾追加一段 turbo/strict/steady 模板（见
 * `ChatPanel.appendEfficiencyBlock`），CLI 会把整段逐字记进 chatHistory。
 * 转录里的用户气泡不含这段（它只是给模型的指令），因此比对前必须剥除，
 * 否则带档位块的轮次永远对不上，「删除消息 / 编辑重发」会静默退化成只删
 * 转录、模型上下文里那条消息还在。
 *
 * 只剥末尾：档位块永远是 prompt 数组的最后一个 text 块（附件块在它之前），
 * 只认末尾才不会误伤正文里恰好出现的同名字样。
 */
function stripEfficiencyBlock(text: string): string {
  let out = text.trimEnd();
  for (const block of [EFFICIENCY_TURBO_PROMPT, EFFICIENCY_STRICT_PROMPT, EFFICIENCY_STEADY_PROMPT]) {
    if (out.endsWith(block)) {
      out = out.slice(0, out.length - block.length).trimEnd();
      break;
    }
  }
  return out;
}

/** A CLI user turn matches a transcript prompt on exact text, or on the prompt
 * being a prefix whose remainder is the agent-side attachment block (sendPrompt
 * appends `AGENT_ATTACHMENT_HEADER` + the file list after the typed text; the
 * transcript records the same list as `（文件：…）` note lines that
 * normalizeUserPromptText strips). */
function cliTurnMatches(hay: string, needle: string): boolean {
  return hay === needle ||
    (hay.startsWith(needle) && hasAgentAttachmentBlock(hay.slice(needle.length)));
}

/** Outcome of locating a deletion's truncation point in the CLI history. */
export type CliHistoryCut =
  /** Splice chatHistory from this entry index onward — the target's own entry,
   * or the first surviving later turn when the target itself was compressed
   * out of the model context but its successors remain. */
  | { kind: "truncate"; index: number }
  /** No CLI entry corresponds to the deleted tail: the model already dropped
   * it (compression) or it was a slash command the CLI never recorded. The
   * transcript deletion stands on its own — the CLI history needs no edit. */
  | { kind: "skip" }
  /** A transcript prompt text is empty (malformed transcript) — refuse. */
  | { kind: "refuse"; reason: "empty" };

/**
 * Locate the truncation point in the CLI's own conversation history for a
 * deleted user prompt. Wire shape (probed, CLI 0.5.19 `saveSessionState` →
 * `~/.iflow/acp/sessions/<id>.json`): `chatHistory` is Gemini-API-form
 * `{ role, parts }` entries; a real user turn carries its typed text in a
 * `role:"user"` entry.
 *
 * The CLI records every real prompt verbatim, so its user turns are a
 * SUBSEQUENCE of the transcript's user prompts: injected turns ("Please
 * continue." from the next-speaker loop, the `This session is being
 * continued…` compression summary) carry DIFFERENT text, and slash commands /
 * turns eaten by compression are simply absent. That makes occurrence order the
 * reliable key — the Nth copy of a prompt in the transcript is the Nth copy in
 * the CLI history. The previous strict prefix match broke on the first
 * injected/absent turn and refused an ordinary delete (the "无法在模型上下文中
 * 验证" report); matching by occurrence is immune to those offsets.
 *
 * Deleting a prompt removes it AND everything after it, so the cut is the
 * target's entry when present, else the first surviving later turn (target
 * compressed away, successors kept — cutting there drops the whole tail).
 * Safety (pitfall #6 — never amputate live context): a cut is trusted only when
 * every EARLIER prompt that is still in the model context sits strictly before
 * it, so a compression-mis-mapped occurrence can never cut into the kept prefix.
 * When that cannot be established the result is `skip` (transcript-only delete)
 * rather than a guessed index. Validated against 97 real delete points across
 * 17 live sessions (compression, injection, image, and slash turns): 0 refusals.
 */
export function findCliHistoryCut(
  chatHistory: unknown,
  allUserTexts: readonly string[],
  targetIndex: number,
  /** 可选的转录→agent 侧文本重写（多仓库协作：`@别名/rel` → 绝对路径）。
   * 宿主发送前会改写提及，而转录保留用户看到的别名形态；比较前必须过同一个
   * 重写，否则带跨根提及的轮次会被误判成「不在模型上下文中」。 */
  rewrite?: (text: string) => string,
): CliHistoryCut {
  if (!Array.isArray(chatHistory)) return { kind: "skip" };
  const turns = allUserTexts
    .map((text) => normalizeUserPromptText(text))
    .map((text) => (rewrite ? rewrite(text) : text));
  if (turns.some((text) => !text)) return { kind: "refuse", reason: "empty" };
  // CLI user turns with their chatHistory index preserved for the splice.
  const cli: { index: number; text: string }[] = [];
  chatHistory.forEach((entry, index) => {
    const text = cliEntryUserText(entry);
    if (text !== null) cli.push({ index, text });
  });
  // Nth transcript occurrence of a prompt -> Nth CLI occurrence, or -1 when the
  // prompt is not in the model context (compressed away / slash command).
  const cache = new Map<number, number>();
  const alignedIndex = (k: number): number => {
    const cached = cache.get(k);
    if (cached !== undefined) return cached;
    const needle = turns[k]!;
    const occurrence = turns.slice(0, k + 1).filter((t) => t === needle).length;
    const matches = cli.filter((c) => cliTurnMatches(c.text, needle));
    const result = occurrence <= matches.length ? matches[occurrence - 1]!.index : -1;
    cache.set(k, result);
    return result;
  };
  for (let k = targetIndex; k < turns.length; k++) {
    const anchor = alignedIndex(k);
    if (anchor < 0) continue;
    // Order consistency proves the occurrence mapping: every surviving turn
    // before k must sit strictly before the anchor (deleting must never amputate
    // kept context) and every surviving turn after k must sit strictly after it
    // (the whole deleted tail must actually leave the model). Compression can
    // remap duplicate prompts onto the wrong surviving copy — one side out of
    // order rejects this anchor instead of guessing.
    let safe = true;
    for (let m = 0; m < turns.length && safe; m++) {
      if (m === k) continue;
      const other = alignedIndex(m);
      if (other < 0) continue;
      if (m < k ? other >= anchor : other <= anchor) safe = false;
    }
    if (safe) return { kind: "truncate", index: anchor };
  }
  return { kind: "skip" };
}

/**
 * Outcome of a "fork a new session from a user turn" cut. Pure helper —
 * the host owns the file I/O and the ACP calls; this only computes what to
 * keep and builds the new session file bytes, always from the SOURCE data
 * (never a mutation of it).
 */
export interface ForkSessionFileCut {
  /** Own-transcript blocks to keep: `blocks.slice(0, blockCount)` — the
   * chosen user block and everything after it are EXCLUDED. */
  blockCount: number;
  /** CLI chatHistory entries to keep: `chatHistory.slice(0, cliIndex)` —
   * the chosen user turn and everything after it are EXCLUDED. */
  cliIndex: number;
  /** The NEW ACP session file content, re-keyed to `newSessionId`. All other
   * source fields (cwd / createdAt / lastActivity / …) are preserved. */
  content: string;
}

/**
 * Build the NEW ACP CLI session file for a fork at `userBlockId`.
 *
 * Semantics: the fork keeps the conversation BEFORE the chosen user turn —
 * the new session ends on the previous assistant reply, ready for the user
 * to send a fresh prompt. Both the own transcript and the CLI chatHistory
 * are cut at the same point, and the cut is verified with the exact same
 * occurrence-alignment as `findCliHistoryCut` (so an injected / compressed
 * turn can never amputate kept context).
 *
 * The SOURCE session is never modified: `blocks` is only read, the parsed
 * source file is spread into a fresh object, and `chatHistory` is sliced
 * into a fresh array. Returns null when the user block is absent, the CLI
 * file is malformed, or the cut cannot be verified — callers must treat that
 * as a refusal, never as permission to fork with an uncut model context.
 */
export function buildForkSessionFile(
  blocks: readonly Block[],
  userBlockId: string,
  rawCliSession: string,
  newSessionId: string,
  rewrite?: (text: string) => string,
): ForkSessionFileCut | null {
  const blockIndex = blocks.findIndex((b) => b.kind === "user" && b.id === userBlockId);
  if (blockIndex < 0) return null;
  const allUserTexts = blocks
    .filter((b) => b.kind === "user")
    .map((b) => b.text);
  const targetIndex = blocks.slice(0, blockIndex).filter((b) => b.kind === "user").length;
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawCliSession) as Record<string, unknown>;
  } catch {
    return null;
  }
  const cut = findCliHistoryCut(parsed.chatHistory, allUserTexts, targetIndex, rewrite);
  if (cut.kind !== "truncate" || !Array.isArray(parsed.chatHistory)) return null;
  return {
    blockCount: blockIndex,
    cliIndex: cut.index,
    // Re-key to the NEW id; keep every other source field verbatim. The
    // source file on disk still carries the OLD id — that is the whole
    // point: the fork is a copy, never a rewrite of the original session.
    content: JSON.stringify({
      ...parsed,
      sessionId: newSessionId,
      chatHistory: parsed.chatHistory.slice(0, cut.index),
    }),
  };
}

export type { ToolDiffUi };
