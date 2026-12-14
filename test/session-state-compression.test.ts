import { describe, it, expect, vi } from "vitest";
import {
  applySessionUpdate,
  beginUserPrompt,
  estimateTokens,
  beginCompressTurn,
  endCompressTurn,
  parseTranscriptJsonl,
  parseCompressionCommand,
  COMPRESSION_COMMAND_NAMES,
  shapePreInjectedContext,
  setPreInjectedContext,
} from "../shared/session-state";
import { countTokens } from "gpt-tokenizer";
import { initialSessionState, extractCorePrompt, splitSystemPromptSections, splitReportedContextSections, type SessionState } from "../shared/messages";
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

describe("compression history-item leak (slash /compress, CLI 0.5.19)", () => {
  const blob = (pending: boolean) =>
    JSON.stringify({
      type: "compression",
      compression: pending
        ? { isPending: true, originalTokenCount: null, newTokenCount: null }
        : { isPending: false, originalTokenCount: 98134, newTokenCount: 7855, summary: "\nThis session is being continued from a previous conversation.\n" },
    });

  it("emits a standalone compression card and drops the stale status line", () => {
    const state: SessionState = initialSessionState();
    // Live shape: the localized "正在压缩…" info line is its own chunk; the
    // compression item (no `text` field on the wire) follows JSON.stringify'd.
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "正在压缩..." } }));
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: blob(false) } }));
    expect(state.blocks.map((b) => b.kind)).toEqual(["compression"]);
    expect(state.blocks.some((b) => b.kind === "text" && b.text.includes("正在压缩"))).toBe(false);
    const card = state.blocks[0]!;
    if (card.kind !== "compression") throw new Error("expected compression");
    expect(card.notice).toBe("上下文已压缩：98134 → 7855 tokens");
    expect(card.summary).toBe("This session is being continued from a previous conversation.");
  });

  it("collapses the pending compression item to a notice-only card", () => {
    const state: SessionState = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: blob(true) } }));
    expect(state.blocks.map((b) => b.kind)).toEqual(["compression"]);
    const card = state.blocks[0]!;
    if (card.kind !== "compression") throw new Error("expected compression");
    expect(card.notice).toBe("正在压缩上下文…");
    expect(card.summary).toBeNull();
    expect(card.isPending).toBe(true);
  });

  it("keeps the status line on the failure path (no completed item)", () => {
    const state: SessionState = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "正在压缩..." } }));
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "压缩聊天历史失败：磁盘空间不足" } }));
    // No completed blob ever arrives — both status lines stay verbatim.
    expect(state.blocks.map((b) => b.kind)).toEqual(["text"]);
    const text = state.blocks[0]!;
    if (text.kind !== "text") throw new Error("expected text");
    expect(text.system).toBe(true);
    expect(text.text).toContain("正在压缩");
    expect(text.text).toContain("压缩聊天历史失败：磁盘空间不足");
  });

  it("upgrades a pending card to done in place instead of stacking a second card", () => {
    const state: SessionState = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: blob(true) } }));
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: blob(false) } }));
    expect(state.blocks.map((b) => b.kind)).toEqual(["compression"]);
    const card = state.blocks[0]!;
    if (card.kind !== "compression") throw new Error("expected compression");
    expect(card.notice).toBe("上下文已压缩：98134 → 7855 tokens");
    expect(card.summary).toBe("This session is being continued from a previous conversation.");
    expect(card.newTokenCount).toBe(7855);
    expect(card.isPending).toBe(false);
  });

  it("strips only the compression status line from a merged system text block", () => {
    const state: SessionState = initialSessionState();
    // Both are system lines, so appendTextToLast merges them into one block.
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "正在压缩..." } }));
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "\n压缩聊天历史失败：磁盘空间不足" } }));
    // A completed item arrives: only the in-progress line is stale; the
    // failure note must survive the segment strip.
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: blob(false) } }));
    expect(state.blocks.map((b) => b.kind)).toEqual(["text", "compression"]);
    const text = state.blocks[0]!;
    if (text.kind !== "text") throw new Error("expected text");
    expect(text.text).not.toContain("正在压缩");
    expect(text.text).toContain("压缩聊天历史失败：磁盘空间不足");
    const card = state.blocks[1]!;
    if (card.kind !== "compression") throw new Error("expected compression");
    expect(card.notice).toBe("上下文已压缩：98134 → 7855 tokens");
  });

  it("leaves torn JSON and unrelated objects verbatim", () => {
    const state: SessionState = initialSessionState();
    const torn = '{"type":"compression","compression":{"isPending":f';
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: torn } }));
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: '{"type":"other","compression":{"a":1}}' } }));
    expect(state.blocks.map((b) => b.kind)).toEqual(["text"]);
    const text = state.blocks[0]!;
    if (text.kind !== "text") throw new Error("expected text");
    expect(text.text).toBe(torn + '{"type":"other","compression":{"a":1}}');
  });

  it("restores /compress history as a compression card without stealing the session label", () => {
    const jsonl = [
      JSON.stringify({ type: "user", message: { content: "修复限流器" } }),
      JSON.stringify({ type: "user", isCompactSummary: true, compressionInfo: { originalTokenCount: 98134, newTokenCount: 7855, summary: "Continued summary." }, message: { content: "Continued summary." } }),
      JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "继续" }] } }),
    ].join("\n");
    const { blocks, firstUserText } = parseTranscriptJsonl(jsonl);
    expect(blocks.map((b) => b.kind)).toEqual(["user", "compression", "text"]);
    const card = blocks[1]!;
    if (card.kind !== "compression") throw new Error("expected compression");
    expect(card.notice).toBe("上下文已压缩：98134 → 7855 tokens");
    expect(card.summary).toBe("Continued summary.");
    expect(firstUserText).toBe("修复限流器");
  });

  it("drops a persisted compressing status line before a completed card on restore", () => {
    const jsonl = [
      JSON.stringify({ type: "user", message: { content: "修复限流器" } }),
      JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "正在压缩..." }] } }),
      JSON.stringify({ type: "user", isCompactSummary: true, compressionInfo: { originalTokenCount: 98134, newTokenCount: 7855, summary: "Continued summary." }, message: { content: "Continued summary." } }),
      JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "继续" }] } }),
    ].join("\n");
    const { blocks } = parseTranscriptJsonl(jsonl);
    expect(blocks.map((b) => b.kind)).toEqual(["user", "compression", "text"]);
    expect(blocks.some((b) => b.kind === "text" && b.text.includes("正在压缩"))).toBe(false);
    const card = blocks[1]!;
    if (card.kind !== "compression") throw new Error("expected compression");
    expect(card.notice).toBe("上下文已压缩：98134 → 7855 tokens");
  });
});

describe("parseCompressionCommand (vendor compress/summarize/compact)", () => {
  it("exposes the vendor-aligned command name set", () => {
    expect([...COMPRESSION_COMMAND_NAMES].sort()).toEqual(["compact", "compress", "summarize"]);
  });

  it("recognises the canonical name and both aliases", () => {
    expect(parseCompressionCommand("/compress")).toBe("compress");
    expect(parseCompressionCommand("/compact")).toBe("compress");
    expect(parseCompressionCommand("/summarize")).toBe("compress");
  });

  it("matches case-insensitively and returns the canonical name", () => {
    expect(parseCompressionCommand("/COMPRESS")).toBe("compress");
    expect(parseCompressionCommand("/Compact")).toBe("compress");
    expect(parseCompressionCommand("/SUMMARIZE")).toBe("compress");
  });

  it("allows trailing arguments", () => {
    expect(parseCompressionCommand("/compress now")).toBe("compress");
    expect(parseCompressionCommand("/compact  --force")).toBe("compress");
    expect(parseCompressionCommand("/summarize\tkeep decisions")).toBe("compress");
  });

  it("tolerates leading whitespace and newlines", () => {
    expect(parseCompressionCommand("  /compress")).toBe("compress");
    expect(parseCompressionCommand("\n\t /compact")).toBe("compress");
    expect(parseCompressionCommand("   \n/summarize")).toBe("compress");
  });

  it("rejects non-command slash input", () => {
    expect(parseCompressionCommand("/usr/bin/node -v")).toBeNull();
    expect(parseCompressionCommand("/init")).toBeNull();
    expect(parseCompressionCommand("//compress")).toBeNull();
    expect(parseCompressionCommand("/ compress")).toBeNull();
    expect(parseCompressionCommand("/compressed")).toBeNull();
    expect(parseCompressionCommand("hello /compress")).toBeNull();
  });

  it("rejects empty and whitespace-only text", () => {
    expect(parseCompressionCommand("")).toBeNull();
    expect(parseCompressionCommand("   ")).toBeNull();
    expect(parseCompressionCommand("\n\t")).toBeNull();
    expect(parseCompressionCommand("/")).toBeNull();
  });
});

describe("preInjectedContext (pre-session empty-state summary)", () => {
  // 预采集（磁盘回退）只产出真实类别——全局记忆 / 项目记忆 / 知识库，
  // 不再生成「系统提示词（本次会话没有捕获到）」占位条目（占位文本既不是
  // 模型实际看到的成本，也不该计入摘要行的 ≈tokens）。
  const collected = () => [
    { kind: "context-file" as const, label: "AGENTS.md", path: "/w/AGENTS.md", content: "# rules" },
    {
      kind: "knowledge" as const,
      label: "项目知识库",
      path: "/w/.iflow/knowledge/index.md",
      from: "/w/AGENTS.md",
      content: "# index",
    },
  ];

  it("shapePreInjectedContext keeps shape identical to the card but drops bodies", () => {
    const shaped = shapePreInjectedContext(collected())!;
    expect(shaped.items).toEqual([
      {
        kind: "context-file", label: "AGENTS.md", path: "/w/AGENTS.md",
        chars: "# rules".length, tokens: estimateTokens("# rules"),
      },
      {
        kind: "knowledge", label: "项目知识库", path: "/w/.iflow/knowledge/index.md",
        from: "/w/AGENTS.md", chars: "# index".length, tokens: estimateTokens("# index"),
      },
    ]);
    // Token count uses the SAME estimator as the message-flow card, and
    // carries no placeholder system-prompt text.
    expect(shaped.tokens).toBe(estimateTokens("# rules") + estimateTokens("# index"));
    expect(shaped.items.some((i) => i.kind === "system")).toBe(false);
    // Bodies never enter the payload — only their measured length does.
    expect(JSON.stringify(shaped)).not.toContain("# rules");
    expect(JSON.stringify(shaped)).not.toContain("# index");
    expect(JSON.stringify(shaped)).not.toContain("系统提示词");
  });

  it("每项 tokens 是对完整 content 的精确 BPE 分词，顶部总数等于各项之和", () => {
    const inputs = [
      { kind: "memory" as const, label: "全局记忆 A", content: "x".repeat(1108) },
      {
        kind: "context-file" as const,
        label: "AGENTS.md",
        path: "/w/AGENTS.md",
        content: "# rules\n中文内容 ×3\n".repeat(7),
      },
      { kind: "knowledge" as const, label: "知识条目", from: "/w/k.md", content: "y ".repeat(900) },
    ];
    const shaped = shapePreInjectedContext(inputs)!;
    // 逐项用真实 tokenizer 精确计数（不是 chars/4 的估算）。
    expect(shaped.items.map((i) => i.tokens)).toEqual(inputs.map((i) => countTokens(i.content)));
    // chars 仍保留，其它使用方不受影响。
    expect(shaped.items.map((i) => i.chars)).toEqual(inputs.map((i) => i.content.length));
    // 顶部总数 = 各项 tokens 之和，头部与明细一致。
    expect(shaped.tokens).toBe(shaped.items.reduce((sum, i) => sum + i.tokens, 0));
    // 正文不进 wire 载荷。
    expect(JSON.stringify(shaped)).not.toContain("# rules");
  });

  it("empty collection shapes to null so the empty state renders nothing", () => {
    expect(shapePreInjectedContext([])).toBeNull();
  });

  it("setPreInjectedContext writes a non-blocks field and leaves blocks untouched", () => {
    const state = initialSessionState();
    beginUserPrompt(state, "hi");
    const before = state.blocks;
    setPreInjectedContext(state, shapePreInjectedContext(collected()));
    expect(state.blocks).toBe(before);
    expect(state.blocks).toHaveLength(1);
    expect(state.blocks.some((b) => (b as { kind: string }).kind === "injected")).toBe(false);
    expect(state.preInjectedContext?.items).toHaveLength(2);
    // Clearing keeps the transcript too.
    setPreInjectedContext(state, null);
    expect(state.preInjectedContext).toBeUndefined();
    expect(state.blocks).toBe(before);
  });
});

describe("splitSystemPromptSections (injected card visual segments)", () => {
  // Wire format proven from the CLI 0.5.19 bundle: P0e joins core and memory
  // with "\n\n---\n\n"; the memory joiner Gva emits "\r\n"-delimited blocks.
  const prompt = [
    "You are iFlow CLI...",
    "",
    "---",
    "",
    "global memory body",
    "",
    "--- Context from: AGENTS.md ---\r\n# repo rules\r\nmore rules\r\n--- End of Context from: AGENTS.md ---",
    "",
    "--- Context from: docs/IFLOW.md ---\r\nnested doc\r\n--- End of Context from: docs/IFLOW.md ---",
  ].join("\n");

  it("splits core, global memory and each context file", () => {
    const sections = splitSystemPromptSections(prompt);
    expect(sections.map((s) => s.kind)).toEqual(["core", "memory", "context-file", "context-file"]);
    expect(sections[0]!.content).toBe("You are iFlow CLI...");
    expect(sections[1]!.content).toBe("global memory body");
    expect(sections[2]).toMatchObject({ path: "AGENTS.md", content: "# repo rules\r\nmore rules" });
    expect(sections[3]).toMatchObject({ path: "docs/IFLOW.md", content: "nested doc" });
  });

  it("omits the memory segment when the prompt has no global memory", () => {
    const noMemory = "core\n\n---\n\n--- Context from: A.md ---\nbody\n--- End of Context from: A.md ---";
    expect(splitSystemPromptSections(noMemory).map((s) => s.kind)).toEqual(["core", "context-file"]);
  });

  it("returns a single core segment for marker-free bodies", () => {
    expect(splitSystemPromptSections("plain fallback text")).toEqual([
      { kind: "core", path: "", content: "plain fallback text" },
    ]);
  });

  it("extractCorePrompt strips memory markers and context-file bodies", () => {
    expect(extractCorePrompt(prompt)).toBe("You are iFlow CLI...");
    expect(extractCorePrompt("plain fallback text")).toBe("plain fallback text");
  });

  it("splits the report into global memory, project memory and knowledge docs", () => {
    const report = [
      "You are iFlow CLI...",
      "",
      "---",
      "",
      "global memory body",
      "",
      "--- Context from: AGENTS.md ---\r\n# repo rules\r\n<!-- Imported from: .iflow/knowledge/index.md -->\r\n# 项目知识索引\r\n<!-- End of import from: .iflow/knowledge/index.md -->\r\ntail rules\r\n--- End of Context from: AGENTS.md ---",
      "",
      "--- Context from: docs/IFLOW.md ---\r\nnested doc\r\n--- End of Context from: docs/IFLOW.md ---",
    ].join("\n");
    const sections = splitReportedContextSections(report);
    expect(sections.map((s) => s.kind)).toEqual([
      "system", "memory", "context-file", "knowledge", "context-file", "context-file",
    ]);
    expect(sections[2]).toMatchObject({ path: "AGENTS.md", content: "# repo rules" });
    expect(sections[3]).toMatchObject({ path: ".iflow/knowledge/index.md", from: "AGENTS.md" });
    expect(sections[3]!.content).toContain("# 项目知识索引");
    expect(sections[4]).toMatchObject({ path: "AGENTS.md", content: "tail rules" });
    expect(sections[5]).toMatchObject({ path: "docs/IFLOW.md", content: "nested doc" });
  });

  it("keeps non-knowledge imports inside project memory", () => {
    const report = [
      "core",
      "",
      "---",
      "",
      "--- Context from: AGENTS.md ---\n" +
        "<!-- Imported from: docs/style.md -->\nstyle rules\n<!-- End of import from: docs/style.md -->\n" +
        "--- End of Context from: AGENTS.md ---",
    ].join("\n");
    const sections = splitReportedContextSections(report);
    expect(sections.map((s) => s.kind)).toEqual(["system", "context-file"]);
    expect(sections[1]!.content).toContain("style rules");
  });

  it("splits the P0e separator even when no context-file markers exist", () => {
    const sections = splitReportedContextSections("core text\n\n---\nglobal only body");
    expect(sections.map((s) => s.kind)).toEqual(["system", "memory"]);
    expect(sections[0]!.content).toBe("core text");
    expect(sections[1]!.content).toBe("global only body");
  });
});

describe("beginCompressTurn / endCompressTurn (silent /compress bridge turns)", () => {
  it("streams the session + stamps compressing without touching blocks", () => {
    const state: SessionState = initialSessionState();
    const blocksBefore = state.blocks;
    beginCompressTurn(state);
    expect(state.status).toBe("streaming");
    expect(state.compressing).toBe(true);
    expect(state.stopReason).toBeNull();
    expect(state.errorMessage).toBeNull();
    expect(state.blocks).toBe(blocksBefore);
  });

  it("endCompressTurn only closes a still-streaming session", () => {
    const state: SessionState = initialSessionState();
    beginCompressTurn(state);
    endCompressTurn(state);
    expect(state.status).toBe("idle");
    // An errored/replaced state is never stomped back to idle.
    const errored: SessionState = initialSessionState();
    errored.status = "error";
    endCompressTurn(errored);
    expect(errored.status).toBe("error");
  });
});
