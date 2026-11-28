import { describe, it, expect, vi } from "vitest";
import {
  applySessionUpdate,
  beginUserPrompt,
  completePrompt,
  estimateSessionUsage,
  estimateTokens,
  estimateTokensChunked,
  estimateMcpContextTokens,
  refreshSessionUsage,
  newSessionState,
  deleteUserMessageById,
  parseTranscriptJsonl,
} from "../shared/session-state";
import { evictBlockPayloads, payloadChars, EVICT_BUDGET_CHARS, initialSessionState, type Block, type ToolBlock } from "../shared/messages";
import type { SessionNotification } from "../src/acp/protocol";

// Mock the tokenizer so we can exercise the heuristic fallback. `vi.hoisted`
// captures `vi` before the `vi.mock` factory is hoisted above the import, so the
// factory body itself never references `vi` directly (required when globals are off).
const { countTokensMock, importActual } = vi.hoisted(() => ({
  countTokensMock: vi.fn<(text: string) => number>(),
  importActual: vi.importActual,
}));

vi.mock("gpt-tokenizer", async () => {
  const actual = await importActual<typeof import("gpt-tokenizer")>("gpt-tokenizer");
  countTokensMock.mockImplementation(actual.countTokens);
  return { ...actual, countTokens: countTokensMock };
});

function notify(update: SessionNotification["update"], sessionId = "s1"): SessionNotification {
  return { sessionId, update };
}

describe("estimateTokens", () => {
  it("uses the real BPE tokenizer for normal input", () => {
    // Sanity check: real o200k_base count, not the CJK heuristic.
    expect(estimateTokens("hello world")).toBe(2);
  });

  it("falls back to the CJK-aware heuristic when the tokenizer throws", () => {
    const text = "hello world";
    countTokensMock.mockImplementationOnce(() => {
      throw new Error("forced fallback");
    });
    const got = estimateTokens(text);
    // Mirrors the heuristic in session-state.ts: CJK/fullwidth/kana ≈ 1.5 tokens,
    // other chars ≈ 0.25 tokens. ASCII "hello world" (11 chars) → ceil(11 * 0.25) = 3.
    const cjk = (text.match(/[　-鿿぀-ヿ＀-￯]/g) ?? []).length;
    const other = text.length - cjk;
    expect(got).toBe(Math.ceil(cjk * 1.5 + other * 0.25));
  });
});

describe("estimateTokensChunked（不阻塞扩展宿主的事件循环）", () => {
  it("长文本的估算结果与一次性估算同量级", async () => {
    const text = "这是一段用于估算的中文文本。".repeat(2000);
    const chunked = await estimateTokensChunked(text, 8000);
    const whole = estimateTokens(text);
    expect(chunked).toBeGreaterThan(0);
    // 分块边界的误差只有常数级：两者必须同量级（不是精确相等）。
    expect(Math.abs(chunked - whole) / whole).toBeLessThan(0.05);
  });

  it("估算期间让出事件循环（定时器能插进来跑）", async () => {
    let ticked = false;
    setTimeout(() => {
      ticked = true;
    }, 0);
    const text = "x".repeat(40_000);
    const tokens = await estimateTokensChunked(text, 8000);
    expect(tokens).toBeGreaterThan(0);
    // 全量 BPE 是一次几百毫秒的同步尖峰；分块版本在块与块之间让出事件循环，
    // 所以排在它前面的定时器有机会跑（= 扩展宿主没有被独占）。
    expect(ticked).toBe(true);
  });

  it("空文本返回 0（不触发任何让出）", async () => {
    expect(await estimateTokensChunked("")).toBe(0);
  });
});

describe("block token cache (P1 incremental usage)", () => {
  it("keeps caches valid through streaming: each append tokenizes only its chunk", () => {
    const state = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "第一轮回答" } }));
    // The chunk itself established the block's cache — turn end adds nothing.
    completePrompt(state, "end_of_turn");
    const before = state.blocks[0]!.tokens!; // capture the NUMBER, not the block ref
    expect(before).toBeGreaterThan(0);

    // Second turn appends to the SAME text block (streaming growth): the
    // cache ACCUMULATES the new chunk's tokens — one tokenize call for the
    // chunk, never a re-scan of the grown block.
    countTokensMock.mockClear();
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "第二轮回答" } }));
    expect(countTokensMock).toHaveBeenCalledTimes(1); // the chunk only, not per-refresh re-scan
    const grown = state.blocks[0]!.tokens!;
    expect(grown).toBeGreaterThan(before);
    expect(state.blocks).toHaveLength(1); // merged into the same block
    countTokensMock.mockClear();
    completePrompt(state, "end_of_turn");
    expect(countTokensMock).not.toHaveBeenCalled(); // caches stayed valid all along
    expect(state.blocks[0]!.tokens).toBe(grown);
  });

  it("reuses the cache across turns for blocks whose content stopped growing", () => {
    const state = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "稳定块" } }));
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "t1", toolName: "ls", title: "", kind: "read", status: "pending" }));
    completePrompt(state, "end_of_turn");
    // All blocks now have caches (turn end established them).
    countTokensMock.mockClear();
    // Next turn: new user prompt (a fresh block — tokenized once).
    beginUserPrompt(state, "新问题");
    completePrompt(state, "end_of_turn");
    // Only the NEW user block was tokenized; the stable text and tool blocks reused caches.
    expect(countTokensMock).toHaveBeenCalledTimes(1);
  });

  it("invalidates a tool block's cache when the reducer updates its content", () => {
    const state = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "t1", toolName: "ls", title: "", kind: "read", status: "pending" }));
    completePrompt(state, "end_of_turn");
    const before = state.blocks[0]!.tokens!;

    // The tool completes with output — the cache must be recomputed, not reused.
    countTokensMock.mockClear();
    applySessionUpdate(state, notify({
      sessionUpdate: "tool_call_update",
      toolCallId: "t1",
      toolName: "ls",
      title: "",
      kind: "read",
      status: "completed",
      content: [{ type: "content", content: { type: "text", text: "新的输出内容" } }],
    }));
    const tool = state.blocks[0]!;
    if (tool.kind !== "tool") throw new Error("expected tool block");
    expect(tool.tokens).not.toBe(before);
    // The update itself consumed one tokenize call (recount at mutation time).
    expect(countTokensMock).toHaveBeenCalledTimes(1);
  });

  it("does NOT recount a tool block on a pure status flip (no content change)", () => {
    const state = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "t1", toolName: "ls", title: "ls", kind: "read", status: "pending" }));
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call_update", toolCallId: "t1", toolName: "ls", title: "ls", kind: "read", status: "completed", content: [{ type: "content", content: { type: "text", text: "输出" } }] }));
    completePrompt(state, "end_of_turn");
    const cached = state.blocks[0]!.tokens!;

    // A later update that only flips status (no new output/diff/title) must
    // ride the cache — the hot tool-update path stays BPE-free.
    countTokensMock.mockClear();
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call_update", toolCallId: "t1", toolName: "ls", title: "ls", kind: "read", status: "in_progress" }));
    expect(countTokensMock).not.toHaveBeenCalled();
    expect(state.blocks[0]!.tokens).toBe(cached);
  });
});

describe("session usage split & real-time refresh", () => {
  it("splits input (user/tool) from output (text/thought)", () => {
    const state = initialSessionState();
    beginUserPrompt(state, "用户的问题");
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "回答内容" } }));
    // tool_call opens without output; the output arrives on the update (wire shape).
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "t1", toolName: "ls", title: "列出目录", kind: "read", status: "pending" }));
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call_update", toolCallId: "t1", toolName: "ls", title: "列出目录", kind: "read", status: "completed", content: [{ type: "content", content: { type: "text", text: "文件清单" } }] }));
    completePrompt(state, "end_of_turn");
    const usage = state.usage!;
    // user prompt + tool block are input; the agent reply is output.
    const expectedInput = estimateTokens("用户的问题") + estimateTokens("列出目录\n文件清单");
    const expectedOutput = estimateTokens("回答内容");
    expect(usage.inputTokens).toBe(expectedInput);
    expect(usage.outputTokens).toBe(expectedOutput);
    expect(usage.totalTokens).toBe(expectedInput + expectedOutput);
  });

  it("refreshSessionUsage is reference-stable when numbers are unchanged", () => {
    const state = initialSessionState();
    beginUserPrompt(state, "问题");
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "回答" } }));
    refreshSessionUsage(state);
    const first = state.usage;
    expect(first).not.toBeNull();
    expect(first!.sources?.contextUsed).toBe("transcript-estimate");
    // No content moved between refreshes → the SAME object is kept (lets the
    // webview's Object.is selector skip a re-render). `capturedAt` is stamped
    // every estimate but deliberately excluded from the stability compare.
    refreshSessionUsage(state);
    expect(state.usage).toBe(first);
  });

  it("refreshSessionUsage grows live mid-stream without waiting for turn end", () => {
    const state = initialSessionState();
    beginUserPrompt(state, "问题");
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "第一段" } }));
    refreshSessionUsage(state);
    const mid = state.usage!;
    expect(mid.outputTokens).toBeGreaterThan(0);
    // More streaming, then a refresh BEFORE completePrompt reflects it.
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "，第二段更长的内容" } }));
    refreshSessionUsage(state);
    const later = state.usage!;
    expect(later.outputTokens).toBeGreaterThan(mid.outputTokens);
    expect(later).not.toBe(mid); // numbers moved → a fresh object
  });

  it("usage is zeroed (not null) from session start so the chip shows immediately", () => {
    const state = initialSessionState();
    expect(state.usage).not.toBeNull();
    expect(state.usage!.inputTokens).toBe(0);
    expect(state.usage!.outputTokens).toBe(0);
    // A new session resets to a fresh zeroed counter, never null.
    beginUserPrompt(state, "问题");
    completePrompt(state, "end_of_turn");
    expect(state.usage!.totalTokens).toBeGreaterThan(0);
    const fresh = newSessionState(state);
    expect(fresh.usage).not.toBeNull();
    expect(fresh.usage!.totalTokens).toBe(0);
  });

  it("U1: a plain transcript estimate is labelled transcript-estimate", () => {
    const state = initialSessionState();
    beginUserPrompt(state, "问题");
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "回答" } }));
    completePrompt(state, "end_of_turn");
    const usage = state.usage!;
    // No Mod report and no compression card: occupancy is the host BPE fold.
    expect(usage.contextUsed).toBe(usage.totalTokens);
    expect(usage.sources?.contextUsed).toBe("transcript-estimate");
    expect(usage.sources?.split).toBe("transcript-estimate");
    expect(usage.usageAuthoritative).toBeUndefined();
    expect(typeof usage.capturedAt).toBe("number");
    expect(usage.capturedAt!).toBeGreaterThan(0);
  });

  it("drops the context counter to the compressed context after /compress", { timeout: 30_000 }, () => {
    const state = initialSessionState();
    beginUserPrompt(state, "很长的历史对话".repeat(1000));
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "很长的历史回复".repeat(1000) } }));
    completePrompt(state, "end_of_turn");
    const before = state.usage!.totalTokens;
    // The compression event arrives (CLI's authoritative post-compression size).
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: JSON.stringify({ type: "compression", compression: { isPending: false, originalTokenCount: before, newTokenCount: 7855, summary: "压缩摘要" } }) } }));
    refreshSessionUsage(state);
    // Everything before the card folds into the CLI's newTokenCount.
    expect(state.usage!.inputTokens).toBe(7855);
    // Post-compression turns count on top of the compressed context.
    beginUserPrompt(state, "压缩后的新问题");
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "压缩后的回答" } }));
    completePrompt(state, "end_of_turn");
    expect(state.usage!.inputTokens).toBe(7855 + estimateTokens("压缩后的新问题"));
    expect(state.usage!.outputTokens).toBe(estimateTokens("压缩后的回答"));
    // The counter dropped — the old cumulative fold could only ever grow.
    expect(state.usage!.totalTokens).toBeLessThan(before);
  });

  it("a pending compression card does not fold the context", () => {
    const state = initialSessionState();
    beginUserPrompt(state, "问题");
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "回答" } }));
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: JSON.stringify({ type: "compression", compression: { isPending: true, originalTokenCount: null, newTokenCount: null } }) } }));
    refreshSessionUsage(state);
    expect(state.usage!.inputTokens).toBe(estimateTokens("问题"));
    expect(state.usage!.outputTokens).toBe(estimateTokens("回答"));
  });

  it("multi-round compression folds at the LAST completed card only", () => {
    const state = initialSessionState();
    beginUserPrompt(state, "第一轮问题");
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: JSON.stringify({ type: "compression", compression: { isPending: false, originalTokenCount: 90000, newTokenCount: 8000, summary: "第一次摘要" } }) } }));
    beginUserPrompt(state, "第二轮问题");
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: JSON.stringify({ type: "compression", compression: { isPending: false, originalTokenCount: 30000, newTokenCount: 3000, summary: "第二次摘要" } }) } }));
    beginUserPrompt(state, "第三轮问题");
    refreshSessionUsage(state);
    // First round's blocks AND the first card fold into the second card's number.
    expect(state.usage!.inputTokens).toBe(3000 + estimateTokens("第三轮问题"));
  });

  it("restored transcripts fold at the isCompactSummary card too", () => {
    const jsonl = [
      JSON.stringify({ type: "user", message: { content: "修复限流器" } }),
      JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "大量历史输出".repeat(100) }] } }),
      JSON.stringify({ type: "user", isCompactSummary: true, compressionInfo: { originalTokenCount: 98134, newTokenCount: 7855, summary: "Continued summary." }, message: { content: "Continued summary." } }),
      JSON.stringify({ type: "user", message: { content: "继续修复" } }),
    ].join("\n");
    const { blocks } = parseTranscriptJsonl(jsonl);
    const usage = estimateSessionUsage(blocks);
    expect(usage.inputTokens).toBe(7855 + estimateTokens("继续修复"));
    // The pre-compression assistant output is out of context too.
    expect(usage.outputTokens).toBe(0);
    // U1: the isCompactSummary card's newTokenCount is a CLI lower-bound floor
    // folded into this host estimate; the split remains a pure estimate.
    expect(usage.sources?.contextUsed).toBe("lower-bound");
    expect(usage.sources?.split).toBe("transcript-estimate");
    expect(typeof usage.capturedAt).toBe("number");
  });

  it("P0-6: contextUsed mirrors the post-fold total and breakdown sums by kind", () => {
    const state = initialSessionState();
    beginUserPrompt(state, "用户的问题");
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "回答内容" } }));
    applySessionUpdate(state, notify({ sessionUpdate: "agent_thought_chunk", content: { type: "text", text: "思考过程" } }));
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "t1", toolName: "ls", title: "列出目录", kind: "read", status: "pending" }));
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call_update", toolCallId: "t1", toolName: "ls", title: "列出目录", kind: "read", status: "completed", content: [{ type: "content", content: { type: "text", text: "文件清单" } }] }));
    refreshSessionUsage(state);
    const usage = state.usage!;
    // contextUsed is the model's carried context, not a separate counter.
    expect(usage.contextUsed).toBe(usage.totalTokens);
    const b = usage.breakdown!;
    expect(b.user).toBe(estimateTokens("用户的问题"));
    expect(b.assistant).toBe(estimateTokens("回答内容"));
    expect(b.thought).toBe(estimateTokens("思考过程"));
    expect(b.tool).toBe(estimateTokens("列出目录\n文件清单"));
    // Every kind lands in exactly one bucket, and they sum to the total.
    expect(b.user + b.assistant + b.tool + b.thought + (b.prefill ?? 0)).toBe(usage.totalTokens);
  });

  it("P0-6: the breakdown folds at the compression boundary too", () => {
    const state = initialSessionState();
    beginUserPrompt(state, "压缩前的历史问题");
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: JSON.stringify({ type: "compression", compression: { isPending: false, originalTokenCount: 90000, newTokenCount: 7855, summary: "摘要" } }) } }));
    beginUserPrompt(state, "压缩后的新问题");
    refreshSessionUsage(state);
    // Pre-compression blocks are out of the fold window entirely.
    expect(state.usage!.breakdown!.user).toBe(estimateTokens("压缩后的新问题"));
    expect(state.usage!.breakdown!.assistant).toBe(0);
  });

  it("P0-6/P1-6: usageCtx stamps window, estimated flag and cost onto the estimate", () => {
    const state = initialSessionState();
    beginUserPrompt(state, "问题");
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "回答" } }));
    refreshSessionUsage(state, {
      contextWindow: 128_000,
      estimated: false,
      costPrice: { input: 2, output: 8 },
    });
    const usage = state.usage!;
    expect(usage.contextWindow).toBe(128_000);
    expect(usage.estimated).toBe(false);
    expect(usage.estimatedCost).toBe(
      (usage.inputTokens / 1_000_000) * 2 + (usage.outputTokens / 1_000_000) * 8,
    );
  });

  it("P1-6: a null price yields a null cost instead of a bogus zero", () => {
    const state = initialSessionState();
    beginUserPrompt(state, "问题");
    refreshSessionUsage(state, { contextWindow: 128_000, estimated: true, costPrice: null });
    expect(state.usage!.estimatedCost).toBeNull();
    expect(state.usage!.estimated).toBe(true);
  });

  it("P0-6/P1-6: a usageCtx change breaks reference stability and re-stamps", () => {
    const state = initialSessionState();
    beginUserPrompt(state, "问题");
    refreshSessionUsage(state, { contextWindow: 128_000, estimated: false, costPrice: null });
    const first = state.usage;
    // Same numbers, same ctx → the object is kept.
    refreshSessionUsage(state, { contextWindow: 128_000, estimated: false, costPrice: null });
    expect(state.usage).toBe(first);
    // Model switch (new window) → a fresh object, old numbers preserved.
    refreshSessionUsage(state, { contextWindow: 200_000, estimated: false, costPrice: null });
    expect(state.usage).not.toBe(first);
    expect(state.usage!.inputTokens).toBe(first!.inputTokens);
    expect(state.usage!.contextWindow).toBe(200_000);
  });

  it("P0-6: completePrompt threads the usage context through", () => {
    const state = initialSessionState();
    beginUserPrompt(state, "问题");
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "回答" } }));
    completePrompt(state, "end_of_turn", { contextWindow: 32_768, estimated: true, costPrice: null });
    expect(state.usage!.contextWindow).toBe(32_768);
    expect(state.usage!.estimated).toBe(true);
  });

  describe("authoritative occupancy overlay (P2-7 usage report)", () => {
    // U1 invariant: the occupancy label and the legacy flag must never
    // disagree — `kernel-report` iff the number is fully authoritative; the
    // split is always a host estimate (wire carries no input/output split).
    type UsageLike = {
      sources?: { contextUsed?: string; split?: string };
      usageAuthoritative?: boolean;
      capturedAt?: number;
    };
    const expectProvenanceConsistent = (u: UsageLike): void => {
      expect(u.sources?.contextUsed === "kernel-report").toBe(u.usageAuthoritative === true);
      expect(u.sources?.split).toBe("transcript-estimate");
      expect(typeof u.capturedAt).toBe("number");
      expect(u.capturedAt!).toBeGreaterThan(0);
    };

    it("completePrompt overlays the reported occupancy and flags it authoritative", () => {
      const state = initialSessionState();
      beginUserPrompt(state, "问题");
      applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "回答" } }));
      completePrompt(state, "end_turn", null, { lastRequestInputTokens: 61_000 });
      const usage = state.usage!;
      expect(usage.contextUsed).toBe(61_000);
      expect(usage.usageAuthoritative).toBe(true);
      // U1: a bare kernel anchor is honestly labelled; the split stays a host
      // estimate (the ACP wire carries no input/output split).
      expect(usage.sources?.contextUsed).toBe("kernel-report");
      expectProvenanceConsistent(usage);
      // The input/output SPLIT stays estimated (the wire carries no split).
      expect(usage.inputTokens).toBe(estimateTokens("问题"));
      expect(state.usageReport).toEqual({ lastRequestInputTokens: 61_000, atBlockCount: state.blocks.length });
    });

    it("without a report the numbers stay estimated (flag absent)", () => {
      const state = initialSessionState();
      beginUserPrompt(state, "问题");
      completePrompt(state, "end_turn", null, null);
      expect(state.usage!.usageAuthoritative).toBeUndefined();
      // U1: no Mod report → an honest transcript estimate, never kernel-report.
      expect(state.usage!.sources?.contextUsed).toBe("transcript-estimate");
      expectProvenanceConsistent(state.usage!);
      expect(state.usageReport ?? null).toBeNull();
    });

    it("a zero/negative report is ignored (gateway emitted nothing)", () => {
      const state = initialSessionState();
      beginUserPrompt(state, "问题");
      completePrompt(state, "end_turn", null, { lastRequestInputTokens: 0 });
      expect(state.usageReport ?? null).toBeNull();
      expect(state.usage!.usageAuthoritative).toBeUndefined();
    });

    it("the anchor survives a growing transcript (occupancy = report + delta)", () => {
      const state = initialSessionState();
      beginUserPrompt(state, "问题");
      completePrompt(state, "end_turn", null, { lastRequestInputTokens: 61_000 });
      expect(state.usage!.usageAuthoritative).toBe(true);
      expect(state.usage!.sources?.contextUsed).toBe("kernel-report");
      expectProvenanceConsistent(state.usage!);
      // A new turn appends blocks: the reported number still describes the
      // model's context AT the anchor, and the appended blocks are the only
      // thing that context gained since (the CLI replays assistant parts, so
      // they genuinely re-enter the next request). Re-folding the whole
      // transcript instead would drop back to the transcript's own biased
      // total — the 2x mismatch against the provider's own fill meter.
      beginUserPrompt(state, "第二个问题");
      refreshSessionUsage(state);
      expect(state.usage!.contextUsed).toBe(61_000 + estimateTokens("第二个问题"));
      // Part of the number is now estimated (the streamed delta) → honest flag.
      expect(state.usage!.usageAuthoritative).toBe(false);
      // U1: even though a kernel anchor exists, the folded delta makes the
      // occupancy part-estimate — never label it kernel-report here.
      expect(state.usage!.sources?.contextUsed).toBe("transcript-estimate");
      expectProvenanceConsistent(state.usage!);
      // The next report lands and re-authorises the overlay.
      completePrompt(state, "end_turn", null, { lastRequestInputTokens: 62_000 });
      expect(state.usage!.contextUsed).toBe(62_000);
      expect(state.usage!.usageAuthoritative).toBe(true);
      expect(state.usage!.sources?.contextUsed).toBe("kernel-report");
      expectProvenanceConsistent(state.usage!);
    });

    it("the reported completion replays into the next request (prefill term)", () => {
      const state = initialSessionState();
      beginUserPrompt(state, "问题");
      applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "回答" } }));
      completePrompt(state, "end_turn", null, { lastRequestInputTokens: 61_000, completionTokens: 4_300 });
      // promptTokenCount covers only the request's INPUT; the CLI appends the
      // generated text (thoughts included) to history, so the carried context
      // at turn end is prompt + completion — and the blocks carrying that text
      // sit inside the anchor, so the delta range must not add them again.
      expect(state.usage!.contextUsed).toBe(65_300);
      expect(state.usage!.usageAuthoritative).toBe(true);
      expect(state.usageReport!.completionTokens).toBe(4_300);
      expect(state.usageReport!.atBlockCount).toBe(state.blocks.length);
    });

    it("cache-read tokens surface as a split, never re-added to occupancy", () => {
      const state = initialSessionState();
      beginUserPrompt(state, "问题");
      completePrompt(state, "end_turn", null, { lastRequestInputTokens: 136_000, cachedReadTokens: 96_000 });
      const usage = state.usage!;
      // Gateway `prompt_tokens` ALREADY folds cache hits in (fork bundle
      // offset 3172990 maps it verbatim). Adding them again — the fork's own
      // saveUsageMetadata commits that error at offset 3166865 — is what makes
      // a 52% fill read as 100% and fire a spurious auto-compress.
      expect(usage.contextUsed).toBe(136_000);
      expect(usage.cacheReadTokens).toBe(96_000);
      expect(usage.usageAuthoritative).toBe(true);
    });

    it("a compression card after the report expires it (fold floor is the CLI's own number)", () => {
      const state = initialSessionState();
      beginUserPrompt(state, "问题");
      completePrompt(state, "end_turn", null, { lastRequestInputTokens: 61_000 });
      // The compression card is a new block → the atBlockCount anchor expires
      // the stale report; the fold's floor (newTokenCount) is itself CLI
      // authoritative, so the bar keeps trustworthy numbers.
      applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: JSON.stringify({ type: "compression", compression: { isPending: false, originalTokenCount: 61_000, newTokenCount: 7_855, summary: "摘要" } }) } }));
      refreshSessionUsage(state);
      expect(state.usage!.usageAuthoritative).toBeUndefined();
      expect(state.usage!.contextUsed).toBe(7_855);
      // U1: with the anchor expired, occupancy is the CLI's post-compression
      // lower-bound floor — a CLI-derived bound, not a fresh per-request
      // report, so it must never be labelled kernel-report.
      expect(state.usage!.sources?.contextUsed).toBe("lower-bound");
      expectProvenanceConsistent(state.usage!);
    });

    it("deleting a user message clears the report (CLI history truncates in lockstep)", () => {
      const state = initialSessionState();
      beginUserPrompt(state, "问题一");
      completePrompt(state, "end_turn", null, { lastRequestInputTokens: 61_000 });
      const userId = state.blocks.find((b) => b.kind === "user")!.id!;
      beginUserPrompt(state, "问题二");
      deleteUserMessageById(state, userId);
      expect(state.usageReport ?? null).toBeNull();
      expect(state.usage!.usageAuthoritative).toBeUndefined();
    });

    it("reference stability accounts for the overlay (report flip forces a new object)", () => {
      const state = initialSessionState();
      beginUserPrompt(state, "问题");
      refreshSessionUsage(state);
      const estimated = state.usage;
      completePrompt(state, "end_turn", null, { lastRequestInputTokens: 61_000 });
      expect(state.usage).not.toBe(estimated);
      // Re-refreshing with nothing changed keeps the SAME authoritative object.
      const reported = state.usage;
      refreshSessionUsage(state);
      expect(state.usage).toBe(reported);
    });
  });
});

describe("evictBlockPayloads (webview long-session memory bound)", () => {
  const tool = (id: string): ToolBlock => ({
    kind: "tool",
    id,
    toolCallId: id,
    toolName: "edit_file",
    title: "Edit",
    toolKind: "edit",
    status: "completed",
    output: "some output",
    locations: [],
    diff: { path: "p.ts", oldText: "a", newText: "b" },
  });

  it("releases heavy payloads of blocks outside the keep window and marks them", () => {
    const blocks: Block[] = [tool("old"), tool("new")];
    const out = evictBlockPayloads(blocks, 1);
    const evicted = out[0] as ToolBlock;
    expect(evicted.evicted).toBe(true);
    expect(evicted.output).toBe("");
    expect(evicted.diff).toBeNull();
    // The turn-review entry must survive eviction (host still has the diff).
    expect(evicted.hadDiff).toBe(true);
    expect(evicted.truncatedChars).toBeUndefined();
    // Identity markers survive — revert chips still render on evicted cards.
    expect(evicted.toolCallId).toBe("old");
    // The kept tail is untouched, same reference.
    expect(out[1]).toBe(blocks[1]);
  });

  it("keeps user text / plan / text blocks and the whole list when within the window", () => {
    const blocks: Block[] = [
      { kind: "user", id: "u1", text: "prompt", images: ["data:image/png;base64,AAA"] },
      { kind: "text", id: "t1", text: "reply" },
    ];
    // keepRecent covers everything → identity-stable, nothing evicted.
    expect(evictBlockPayloads(blocks, 5)).toBe(blocks);
    const out = evictBlockPayloads(blocks, 1);
    const user = out[0] as Extract<Block, { kind: "user" }>;
    expect(user.evicted).toBe(true);
    expect(user.images).toBeUndefined();
    // The typed prompt itself is never released (delete/regenerate scans).
    expect(user.text).toBe("prompt");
    expect(out[1]).toBe(blocks[1]);
  });

  it("evicts thought text and compression summaries", () => {
    const blocks: Block[] = [
      { kind: "thought", id: "th", text: "reasoning…" },
      { kind: "compression", id: "c", notice: "已压缩", summary: "long summary", newTokenCount: 10 },
      { kind: "text", id: "tail", text: "x" },
    ];
    const out = evictBlockPayloads(blocks, 1);
    const thought = out[0] as Extract<Block, { kind: "thought" }>;
    const comp = out[1] as Extract<Block, { kind: "compression" }>;
    expect(thought.text).toBe("");
    expect(thought.evicted).toBe(true);
    expect(comp.summary).toBeNull();
    expect(comp.evicted).toBe(true);
    // The one-line notice carries the compression numbers — never released.
    expect(comp.notice).toBe("已压缩");
  });

  it("recurses into subagent entries", () => {
    const blocks: Block[] = [
      {
        kind: "subagent",
        id: "sa",
        agentId: "a1",
        taskToolCallId: null,
        title: "task",
        status: "completed",
        agentType: null,
        entries: [tool("nested"), { kind: "thought", id: "nth", text: "deep" }],
      },
      { kind: "text", id: "tail", text: "x" },
    ];
    const out = evictBlockPayloads(blocks, 1);
    const card = out[0] as Extract<Block, { kind: "subagent" }>;
    const nestedTool = card.entries[0] as ToolBlock;
    const nestedThought = card.entries[1] as Extract<Block, { kind: "thought" }>;
    expect(nestedTool.output).toBe("");
    expect(nestedTool.diff).toBeNull();
    expect(nestedTool.evicted).toBe(true);
    expect(nestedThought.text).toBe("");
  });

  it("is idempotent: a second pass returns the same array and block references", () => {
    const blocks: Block[] = [tool("old"), tool("new")];
    const once = evictBlockPayloads(blocks, 1);
    const twice = evictBlockPayloads(once, 1);
    expect(twice).toBe(once);
    expect(twice[0]).toBe(once[0]);
  });

  const heavy = (id: string, chars: number): ToolBlock => ({
    ...tool(id),
    output: "x".repeat(chars),
    diff: null,
  });

  it("cuts the keep window by char budget on heavy-block sessions", () => {
    // The probed bloat shape: few blocks, monster payloads — a pure block
    // count would keep all of it (249 blocks / 23.4MB session, 2026-10).
    const blocks: Block[] = Array.from({ length: 60 }, (_, i) => heavy(`t${i}`, 100_000));
    const out = evictBlockPayloads(blocks, 200);
    // 4M budget / 100K per block = 40 kept, the older 20 released.
    expect(out.filter((b) => (b as ToolBlock).evicted)).toHaveLength(20);
    expect((out[19] as ToolBlock).evicted).toBe(true);
    expect((out[20] as ToolBlock).evicted).toBeUndefined();
    expect((out[20] as ToolBlock).output).toBe("x".repeat(100_000));
    const keptPayload = out
      .slice(20)
      .reduce((sum, b) => sum + payloadChars(b), 0);
    expect(keptPayload).toBeLessThanOrEqual(EVICT_BUDGET_CHARS);
  });

  it("floors the keep window at minKeep even when monster blocks blow the budget", () => {
    const blocks: Block[] = Array.from({ length: 30 }, (_, i) => heavy(`m${i}`, 1_000_000));
    const out = evictBlockPayloads(blocks, 200);
    // Budget would keep ~4, the floor keeps the 20 newest turns renderable.
    expect(out.filter((b) => (b as ToolBlock).evicted)).toHaveLength(10);
    expect((out[9] as ToolBlock).evicted).toBe(true);
    expect((out[10] as ToolBlock).evicted).toBeUndefined();
    // The floor is a parameter, not a magic number.
    const tight = evictBlockPayloads(blocks, 200, EVICT_BUDGET_CHARS, 5);
    expect(tight.filter((b) => (b as ToolBlock).evicted)).toHaveLength(25);
  });

  it("keeps the full block-count window when payloads are light", () => {
    const blocks: Block[] = Array.from({ length: 250 }, (_, i) => tool(`l${i}`));
    const out = evictBlockPayloads(blocks, 200);
    expect(out.filter((b) => (b as ToolBlock).evicted)).toHaveLength(50);
    expect((out[49] as ToolBlock).evicted).toBe(true);
    expect((out[50] as ToolBlock).evicted).toBeUndefined();
  });

  it("payloadChars measures exactly what eviction releases", () => {
    expect(payloadChars(tool("t"))).toBe("some output".length + 2);
    expect(payloadChars({ kind: "thought", id: "th", text: "abc" })).toBe(3);
    expect(payloadChars({ kind: "user", id: "u", text: "p", images: ["abcd", "ef"] })).toBe(6);
    expect(
      payloadChars({ kind: "compression", id: "c", notice: "n", summary: "sum", newTokenCount: 1 }),
    ).toBe(3);
    expect(payloadChars({ kind: "text", id: "x", text: "never released" })).toBe(0);
    expect(
      payloadChars({
        kind: "subagent",
        id: "sa",
        agentId: null as unknown as string,
        taskToolCallId: null,
        title: "t",
        status: "completed",
        agentType: null,
        entries: [tool("n"), { kind: "thought", id: "nt", text: "deep" }],
      }),
    ).toBe("some output".length + 2 + 4);
  });

  it("releases injected-context bodies and counts them in the budget", () => {
    const blocks: Block[] = [
      {
        kind: "injected",
        id: "inj",
        notice: "n",
        tokens: 123,
        items: [
          { kind: "system", label: "系统提示词", content: "sys prompt body" },
          { kind: "context-file", label: "AGENTS.md", path: "/w/AGENTS.md", content: "file body" },
        ],
      },
      tool("keep"),
    ];
    expect(payloadChars(blocks[0]!)).toBe("sys prompt body".length + "file body".length);
    const out = evictBlockPayloads(blocks, 1);
    const inj = out[0] as Extract<Block, { kind: "injected" }>;
    expect(inj.evicted).toBe(true);
    expect(inj.items.every((i) => i.content === "")).toBe(true);
    // The token chip on the collapsed header survives body eviction.
    expect(inj.tokens).toBe(123);
    // Identity survives eviction: labels/paths keep the card readable.
    expect(inj.items[0]!.label).toBe("系统提示词");
    expect(inj.items[1]!.path).toBe("/w/AGENTS.md");
    expect(inj.notice).toBe("n");
    // Idempotent: a second pass finds nothing to release.
    expect(evictBlockPayloads(out, 1)).toBe(out);
  });
});

describe("estimateMcpContextTokens", () => {
  it("sums the BPE of each tool declaration JSON", () => {
    const tools = [
      { name: "do_it", description: "does it", schema: { type: "object", properties: { msg: { type: "string" } } } },
      { name: "second" },
    ];
    const expected =
      estimateTokens(JSON.stringify({ name: "do_it", description: "does it", parameters: { type: "object", properties: { msg: { type: "string" } } } })) +
      estimateTokens(JSON.stringify({ name: "second" }));
    expect(estimateMcpContextTokens(tools)).toBe(expected);
  });
  it("keeps an honest floor for schemaOmitted tools and counts nothing for an empty list", () => {
    expect(estimateMcpContextTokens([])).toBe(0);
    const omitted = [{ name: "big", description: "huge schema", schemaOmitted: true, schema: { type: "object", properties: { x: { type: "array", items: { description: "x".repeat(5000) } } } } }];
    expect(estimateMcpContextTokens(omitted)).toBe(estimateTokens(JSON.stringify({ name: "big", description: "huge schema" })));
  });
});
