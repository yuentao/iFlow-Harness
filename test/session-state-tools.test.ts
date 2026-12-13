import { describe, it, expect, vi } from "vitest";
import {
  applySessionUpdate,
  attachSynthesizedDiff,
  beginUserPrompt,
  findToolBlockById,
  parseEditArgs,
  parseToolFilePath,
  snapshotEditDiff,
  synthesizeEditDiff,
  extractTextOutput,
  extractDiff,
  deleteUserMessageById,
  toAgentPromptText,
  MAX_TOOL_OUTPUT_STORE_CHARS,
} from "../shared/session-state";
import { initialSessionState, type Block, type ToolBlock } from "../shared/messages";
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

describe("tool diffs (M2)", () => {
  it("attaches a structured diff from tool_call_update content", () => {
    const state = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "t1", toolName: "edit_file", kind: "edit", status: "pending" }));
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call_update",
        toolCallId: "t1",
        status: "completed",
        content: [
          { type: "diff", path: "src/a.ts", oldText: "const a = 1;", newText: "const a = 2;" },
        ],
      }),
    );
    const tool = state.blocks[0]!;
    expect(tool.kind).toBe("tool");
    expect(tool.kind === "tool" && tool.diff).toEqual({ path: "src/a.ts", oldText: "const a = 1;", newText: "const a = 2;" });
  });

  it("keeps the previous diff when a later update carries none", () => {
    const state = initialSessionState();
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call",
        toolCallId: "t1",
        toolName: "edit_file",
        kind: "edit",
        status: "pending",
        content: [{ type: "diff", path: "src/a.ts", oldText: "old", newText: "new" }],
      }),
    );
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call_update",
        toolCallId: "t1",
        status: "completed",
        content: [{ type: "content", content: { type: "text", text: "done" } }],
      }),
    );
    const tool = state.blocks[0]!;
    expect(tool.kind === "tool" && tool.diff).toMatchObject({ path: "src/a.ts" });
  });

  it("extractDiff ignores malformed items and non-arrays", () => {
    expect(extractDiff(null)).toBeNull();
    expect(extractDiff([{ type: "content", content: { type: "text", text: "x" } }])).toBeNull();
    expect(extractDiff([{ type: "diff", oldText: "a", newText: "b" }])).toBeNull();
    expect(extractDiff([{ type: "diff", path: "p", oldText: null, newText: "new file" }])).toEqual({
      path: "p",
      oldText: null,
      newText: "new file",
    });
  });
});

describe("MCP edit-tool diff synthesis", () => {
  it("parseEditArgs recognizes desktop-commander edit shapes", () => {
    expect(parseEditArgs({ file_path: "/a/b.ts", old_string: "x", new_string: "y" })).toEqual({
      path: "/a/b.ts",
      edits: [{ oldText: "x", newText: "y", expectedReplacements: 1 }],
    });
    expect(parseEditArgs({ path: "/a/b.ts", old_text: "x", new_text: "y", expected_replacements: 3 })).toEqual({
      path: "/a/b.ts",
      edits: [{ oldText: "x", newText: "y", expectedReplacements: 3 }],
    });
    // Batch edits ride inside `edits`.
    const batch = parseEditArgs({
      path: "/a/b.ts",
      edits: [
        { old_text: "a", new_text: "b" },
        { old_text: "c", new_text: "d" },
      ],
    });
    expect(batch?.edits.length).toBe(2);
    // Generic wire shape.
    expect(parseEditArgs({ path: "p", oldText: "o", newText: "n" })).not.toBeNull();
  });

  it("parseEditArgs rejects non-edit and malformed args", () => {
    expect(parseEditArgs(null)).toBeNull();
    expect(parseEditArgs("string")).toBeNull();
    expect(parseEditArgs([])).toBeNull();
    // No recognized old/new pair (write-style content cannot be reversed).
    expect(parseEditArgs({ file_path: "/a/b.ts", content: "whole file" })).toBeNull();
    // No path.
    expect(parseEditArgs({ old_string: "x", new_string: "y" })).toBeNull();
    // Mixed pair keys must not cross-match.
    expect(parseEditArgs({ path: "p", old_string: "x", new_text: "y" })).toBeNull();
  });

  it("synthesizeEditDiff reverses a single replacement against the post-edit file", () => {
    const parsed = parseEditArgs({ file_path: "/a/b.ts", old_string: "const a = 1;", new_string: "const a = 2;" })!;
    const post = "line0\nconst a = 2;\nline2\n";
    const diff = synthesizeEditDiff(parsed, post)!;
    expect(diff).not.toBeNull();
    expect(diff.newText).toBe(post);
    expect(diff.oldText).toBe("line0\nconst a = 1;\nline2\n");
  });

  it("synthesizeEditDiff undoes batch edits in reverse order", () => {
    const parsed = parseEditArgs({
      path: "/a/b.ts",
      edits: [
        { old_text: "alpha", new_text: "ALPHA" },
        { old_text: "beta", new_text: "BETA" },
      ],
    })!;
    const post = "ALPHA and BETA\n";
    const diff = synthesizeEditDiff(parsed, post)!;
    expect(diff.oldText).toBe("alpha and beta\n");
  });

  it("synthesizeEditDiff bails when occurrence count disagrees with the tool", () => {
    const parsed = parseEditArgs({ file_path: "/a/b.ts", old_string: "x", new_string: "y", expected_replacements: 2 })!;
    // Only one "y" on disk — the file moved on or the count is wrong: no guess.
    expect(synthesizeEditDiff(parsed, "y\n")).toBeNull();
    // Missing fragment entirely.
    const missing = parseEditArgs({ file_path: "/a/b.ts", old_string: "x", new_string: "zzz" })!;
    expect(synthesizeEditDiff(missing, "nothing here\n")).toBeNull();
  });

  it("synthesizeEditDiff bails on deletions, no-ops, and oversized files", () => {
    // Pure deletion: nothing left to anchor the reversal.
    const del = parseEditArgs({ path: "p", old_string: "gone", new_string: "" })!;
    expect(synthesizeEditDiff(del, "rest\n")).toBeNull();
    // No-op edit.
    const noop = parseEditArgs({ path: "p", old_string: "same", new_string: "same" })!;
    expect(synthesizeEditDiff(noop, "same\n")).toBeNull();
    // Oversized post-edit content is skipped.
    const big = parseEditArgs({ path: "p", old_string: "x", new_string: "y" })!;
    expect(synthesizeEditDiff(big, "y".repeat(256 * 1024 + 10))).toBeNull();
  });

  it("attachSynthesizedDiff attaches to a top-level tool block and recounts tokens", () => {
    const state = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "t1", toolName: "edit_block", kind: "other", status: "pending" }));
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call_update", toolCallId: "t1", status: "completed", content: [{ type: "content", content: { type: "text", text: "ok" } }] }));
    const idx = attachSynthesizedDiff(state, "t1", { path: "/a/b.ts", oldText: "old", newText: "new" });
    expect(idx).toBe(0);
    const tool = state.blocks[0]!;
    expect(tool.kind === "tool" && tool.diff).toEqual({ path: "/a/b.ts", oldText: "old", newText: "new" });
    // A second attach must not overwrite (wire diff / first synthesis wins).
    expect(attachSynthesizedDiff(state, "t1", { path: "other", oldText: "x", newText: "y" })).toBeNull();
  });

  it("attachSynthesizedDiff reaches nested SubAgent entries and reports the card index", () => {
    const state = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "task-1", toolName: "task", title: "Launch agent(x): 编辑", kind: "other", status: "in_progress" }));
    applySessionUpdate(
      state,
      { sessionId: "s1", agentId: "agent-1", update: { sessionUpdate: "tool_call", toolCallId: "n1", toolName: "edit_block", kind: "other", status: "completed" } },
    );
    const idx = attachSynthesizedDiff(state, "n1", { path: "/a/b.ts", oldText: "old", newText: "new" });
    expect(idx).toBe(0); // the SubAgent card index rides the blockPatch
    const sub = state.blocks[0]!;
    expect(sub.kind).toBe("subagent");
    if (sub.kind === "subagent") {
      const nested = sub.entries.find((e) => e.kind === "tool");
      expect(nested && nested.kind === "tool" && nested.diff?.path).toBe("/a/b.ts");
    }
    expect(findToolBlockById(state.blocks, "n1")).not.toBeNull();
    expect(findToolBlockById(state.blocks, "missing")).toBeNull();
  });

  it("wire structured diff always wins over synthesis targets", () => {
    // Blocks that already carry a wire diff are never touched (attach returns
    // null) — the reducer's extractDiff path remains the priority source.
    const state = initialSessionState();
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call",
        toolCallId: "t1",
        toolName: "replace",
        kind: "edit",
        status: "completed",
        content: [{ type: "diff", path: "wire.ts", oldText: "a", newText: "b" }],
      }),
    );
    expect(attachSynthesizedDiff(state, "t1", { path: "synth.ts", oldText: "x", newText: "y" })).toBeNull();
    const tool = state.blocks[0]!;
    expect(tool.kind === "tool" && tool.diff?.path).toBe("wire.ts");
  });

  it("parseToolFilePath extracts paths from any tool's args", () => {
    expect(parseToolFilePath({ file_path: "/a/b.ts", content: "whole file" })).toBe("/a/b.ts");
    expect(parseToolFilePath({ path: "src/x.ts", pattern: "anything" })).toBe("src/x.ts");
    expect(parseToolFilePath({ absolute_path: "/a/b.ts" })).toBe("/a/b.ts");
    expect(parseToolFilePath({ query: "no path here" })).toBeNull();
    expect(parseToolFilePath(null)).toBeNull();
    expect(parseToolFilePath("string")).toBeNull();
  });

  it("snapshotEditDiff turns before/after disk content into a diff for any tool", () => {
    // Modification (any edit shape — replace, write, sed, MCP editor…).
    expect(snapshotEditDiff({ path: "/a/b.ts", content: "old\n" }, "new\n")).toEqual({
      path: "/a/b.ts",
      oldText: "old\n",
      newText: "new\n",
    });
    // Creation: absent before, content after (write_file style).
    expect(snapshotEditDiff({ path: "/a/b.ts", content: null }, "brand new\n")).toEqual({
      path: "/a/b.ts",
      oldText: null,
      newText: "brand new\n",
    });
    // Deletion: content before, gone after.
    expect(snapshotEditDiff({ path: "/a/b.ts", content: "was here\n" }, null)).toEqual({
      path: "/a/b.ts",
      oldText: "was here\n",
      newText: null,
    });
    // No-op (a read tool, or an edit that changed nothing) → no diff.
    expect(snapshotEditDiff({ path: "/a/b.ts", content: "same\n" }, "same\n")).toBeNull();
    // Absent before AND after (a failed creation) → no diff.
    expect(snapshotEditDiff({ path: "/a/b.ts", content: null }, null)).toBeNull();
    // Oversized content on either side is skipped.
    expect(snapshotEditDiff({ path: "/a/b.ts", content: "x" }, "y".repeat(256 * 1024 + 1))).toBeNull();
    expect(snapshotEditDiff({ path: "/a/b.ts", content: "x".repeat(256 * 1024 + 1) }, "y")).toBeNull();
  });
});

describe("extractTextOutput", () => {
  it("concatenates text content items", () => {
    expect(
      extractTextOutput([{ type: "content", content: { type: "text", text: "a" } }, { type: "content", content: { type: "text", text: "b" } }]),
    ).toBe("ab");
  });

  it("ignores diff items and malformed input", () => {
    expect(extractTextOutput([{ type: "diff", path: "x" }])).toBe("");
    expect(extractTextOutput(null)).toBe("");
    expect(extractTextOutput("nope")).toBe("");
  });
});

describe("toAgentPromptText (CLI slash-command disambiguation)", () => {
  const commands = [
    { name: "init" },
    { name: "help" },
    { name: "commit", _meta: { altName: ["coc"] } },
  ];

  it("passes plain text through verbatim", () => {
    expect(toAgentPromptText("hello world", commands)).toBe("hello world");
    expect(toAgentPromptText("  spaced  ", commands)).toBe("  spaced  ");
  });

  it("passes known commands through verbatim (name, altName, with args)", () => {
    expect(toAgentPromptText("/init", commands)).toBe("/init");
    expect(toAgentPromptText("/init foo", commands)).toBe("/init foo");
    expect(toAgentPromptText("/coc", commands)).toBe("/coc");
    expect(toAgentPromptText("  /init", commands)).toBe("  /init");
  });

  it("escapes unknown /-leading text with U+200B", () => {
    expect(toAgentPromptText("/foo", commands)).toBe("\u200B/foo");
    expect(toAgentPromptText("/foo bar", commands)).toBe("\u200B/foo bar");
    expect(toAgentPromptText(" /unknown", commands)).toBe("\u200B/unknown");
  });

  it("exempts path-like invocations (CLI T8u mirror)", () => {
    expect(toAgentPromptText("/usr/bin/node -v", commands)).toBe("/usr/bin/node -v");
    expect(toAgentPromptText("/Users/outlo/report.md", commands)).toBe("/Users/outlo/report.md");
    expect(toAgentPromptText("C:/tools/run.exe", commands)).toBe("C:/tools/run.exe");
    expect(toAgentPromptText("c:/tools/run.exe", commands)).toBe("c:/tools/run.exe");
    expect(toAgentPromptText("./scripts/build.sh", commands)).toBe("./scripts/build.sh");
    expect(toAgentPromptText("../parent/dir", commands)).toBe("../parent/dir");
    expect(toAgentPromptText("~/notes/todo.txt", commands)).toBe("~/notes/todo.txt");
    expect(toAgentPromptText("\\\\server\\share\\file", commands)).toBe("\\\\server\\share\\file");
    expect(toAgentPromptText("/Program Files x/app", commands)).toBe("/Program Files x/app");
  });

  it("still escapes slash text that is neither command nor path", () => {
    // ".md" is not a separator-led token: /notes.md is a command attempt for
    // the CLI (no separator after the first token), so it must be escaped.
    expect(toAgentPromptText("/notes.md", commands)).toBe("\u200B/notes.md");
    expect(toAgentPromptText("/初始化 项目", commands)).toBe("\u200B/初始化 项目");
  });

  it("passes everything through when the command list is empty", () => {
    expect(toAgentPromptText("/anything", [])).toBe("/anything");
  });
});

describe("tool output truncation (P0-2)", () => {
  it("caps output at MAX_TOOL_OUTPUT_STORE_CHARS and records truncatedChars", () => {
    const state = initialSessionState();
    const big = "y".repeat(MAX_TOOL_OUTPUT_STORE_CHARS + 100);
    applySessionUpdate(state, notify({
      sessionUpdate: "tool_call_update",
      toolCallId: "t1",
      toolName: "read_file",
      title: "",
      kind: "read",
      status: "completed",
      content: [{ type: "content", content: { type: "text", text: big } }],
    }));
    const tool = state.blocks[0]!;
    if (tool.kind !== "tool") throw new Error("expected tool block");
    expect(tool.output.length).toBe(MAX_TOOL_OUTPUT_STORE_CHARS);
    expect(tool.truncatedChars).toBe(100);
  });

  it("does not truncate output below the cap (truncatedChars absent)", () => {
    const state = initialSessionState();
    applySessionUpdate(state, notify({
      sessionUpdate: "tool_call_update",
      toolCallId: "t1",
      toolName: "read_file",
      title: "",
      kind: "read",
      status: "completed",
      content: [{ type: "content", content: { type: "text", text: "short" } }],
    }));
    const tool = state.blocks[0]!;
    if (tool.kind !== "tool") throw new Error("expected tool block");
    expect(tool.output).toBe("short");
    expect(tool.truncatedChars).toBeUndefined();
  });

  it("does NOT truncate diff newText (revert matches disk content verbatim)", () => {
    const state = initialSessionState();
    const bigNew = "z".repeat(64 * 1024 + 500);
    applySessionUpdate(state, notify({
      sessionUpdate: "tool_call_update",
      toolCallId: "t1",
      toolName: "edit",
      title: "",
      kind: "edit",
      status: "completed",
      content: [{ type: "diff", path: "a.txt", oldText: "old", newText: bigNew }],
    }));
    const tool = state.blocks[0]!;
    if (tool.kind !== "tool") throw new Error("expected tool block");
    expect(tool.diff?.newText).toBe(bigNew); // intact
    expect(tool.truncatedChars).toBeUndefined();
  });
});

describe("tool block lookup index (upsertToolBlock)", () => {
  const toolCall = (toolCallId: string): SessionNotification["update"] => ({
    sessionUpdate: "tool_call",
    toolCallId,
    toolName: "replace",
    title: `Editing ${toolCallId}`,
    kind: "edit",
    status: "pending",
  });
  const toolUpdate = (toolCallId: string, text: string): SessionNotification["update"] => ({
    sessionUpdate: "tool_call_update",
    toolCallId,
    status: "completed",
    content: [{ type: "content", content: { type: "text", text } }],
  });
  /** Block content without the host-minted ids — the id counter is global, so
   *  two parallel runs never mint the same ids. */
  const shape = (blocks: Block[]): unknown[] =>
    blocks.map((block) => {
      const copy = { ...block } as Record<string, unknown>;
      delete copy["id"];
      return copy;
    });
  const toolCount = (blocks: Block[]): number =>
    blocks.filter((block) => block.kind === "tool").length;

  it("updates a deep tool block in place instead of appending a duplicate", () => {
    const state = initialSessionState();
    applySessionUpdate(state, notify(toolCall("t1")));
    // 150 later blocks: the tool block is deep in the transcript — the old
    // reverse scan had to walk the whole array on every tool frame.
    for (let i = 0; i < 150; i++) beginUserPrompt(state, `msg ${i}`);
    const before = state.blocks.length;
    applySessionUpdate(state, notify(toolUpdate("t1", "done")));
    expect(state.blocks).toHaveLength(before);
    expect(toolCount(state.blocks)).toBe(1);
    expect(state.blocks[0]).toMatchObject({ kind: "tool", toolCallId: "t1", status: "completed" });
  });

  it("agrees frame by frame with a full-scan reference run", () => {
    const warm = initialSessionState();
    const cold = initialSessionState();
    const frames: SessionNotification["update"][] = [
      toolCall("t1"),
      toolCall("t2"),
      toolUpdate("t1", "one"),
      toolCall("t3"),
      toolUpdate("t1", "two"),
      toolUpdate("t2", "three"),
      toolUpdate("t3", "four"),
    ];
    for (const frame of frames) {
      applySessionUpdate(warm, notify(frame));
      // A FRESH array has no index entry → the reference run always takes the
      // old full-scan path. Both runs must end up with the same transcript.
      cold.blocks = [...cold.blocks];
      applySessionUpdate(cold, notify(frame));
      expect(shape(warm.blocks)).toEqual(shape(cold.blocks));
    }
  });

  it("resolves to the LAST occurrence, exactly like the old reverse scan", () => {
    const state = initialSessionState();
    const first: ToolBlock = {
      kind: "tool",
      toolCallId: "dup",
      toolName: "replace",
      title: "first",
      toolKind: "edit",
      status: "pending",
      output: "one",
      locations: [],
      diff: null,
    };
    const second: ToolBlock = { ...first, output: "two" };
    state.blocks = [first, { kind: "text", text: "between" }, second];
    applySessionUpdate(state, notify(toolUpdate("dup", "done")));
    // The last one wins (the reverse scan hit it first) — the earlier block
    // stays untouched.
    expect(state.blocks[2]).toMatchObject({ status: "completed", output: "done" });
    expect(state.blocks[0]).toMatchObject({ status: "pending", output: "one" });
    expect(state.blocks).toHaveLength(3);
  });

  it("rebuilds the index when a mid-insert shifts the cached position", () => {
    const state = initialSessionState();
    beginUserPrompt(state, "hello");
    applySessionUpdate(state, notify(toolCall("t1")));
    expect(state.blocks.map((b) => b.kind)).toEqual(["user", "tool"]);
    // A block spliced in BEFORE the first user block shifts every later
    // block by one (the cached position goes stale). Use a plain text block
    // now that the injected-context card is gone.
    state.blocks.unshift({ kind: "text", id: "b-shift", text: "shift" } as Block);
    expect(state.blocks.map((b) => b.kind)).toEqual(["text", "user", "tool"]);
    // The update must land on the ORIGINAL tool block (now at index 2).
    applySessionUpdate(state, notify(toolUpdate("t1", "done")));
    expect(state.blocks).toHaveLength(3);
    expect(toolCount(state.blocks)).toBe(1);
    expect(state.blocks[2]).toMatchObject({ kind: "tool", toolCallId: "t1", status: "completed" });
  });

  it("re-appends after the tool block was truncated away (same verdict as the old scan)", () => {
    const state = initialSessionState();
    beginUserPrompt(state, "hello");
    applySessionUpdate(state, notify(toolCall("t1")));
    const user = state.blocks[0];
    if (!user || user.kind !== "user") throw new Error("expected a user block");
    deleteUserMessageById(state, user.id!);
    expect(state.blocks).toHaveLength(0);
    // The tool block is gone → the update creates a fresh one (the old scan
    // reached the same verdict).
    applySessionUpdate(state, notify(toolUpdate("t1", "done")));
    expect(state.blocks).toHaveLength(1);
    expect(state.blocks[0]).toMatchObject({ kind: "tool", toolCallId: "t1", status: "completed" });
  });

  it("scopes the index per block list (a fresh list never inherits another's index)", () => {
    const a = initialSessionState();
    const b = initialSessionState();
    applySessionUpdate(a, notify(toolCall("t1")));
    expect(a.blocks).toHaveLength(1);
    expect(b.blocks).toHaveLength(0);
    // The same toolCallId in another list is a DIFFERENT tool block — the
    // index must not leak across lists.
    applySessionUpdate(b, notify(toolCall("t1")));
    expect(b.blocks).toHaveLength(1);
    expect(b.blocks[0]).toMatchObject({ kind: "tool", toolCallId: "t1" });
  });

  it("is idempotent: the same tool frame twice leaves one block with the same content", () => {
    const state = initialSessionState();
    applySessionUpdate(state, notify(toolCall("t1")));
    const update = toolUpdate("t1", "done");
    applySessionUpdate(state, notify(update));
    const after = shape(state.blocks);
    applySessionUpdate(state, notify(update));
    expect(state.blocks).toHaveLength(1);
    expect(toolCount(state.blocks)).toBe(1);
    expect(shape(state.blocks)).toEqual(after);
  });

  it("keeps the blocks array reference stable across tool frames", () => {
    const state = initialSessionState();
    const before = state.blocks;
    applySessionUpdate(state, notify(toolCall("t1")));
    applySessionUpdate(state, notify(toolUpdate("t1", "done")));
    // The reducer mutates in place — the array identity must not change (the
    // webview's identity-stable contract depends on it).
    expect(state.blocks).toBe(before);
  });
});

/**
 * 委派类工具调用的任务结构（`ToolBlock.superTasks`）。
 *
 * 单一真源 = **宿主实际派发了什么**。两个原因让卡片不能只回解 `input`：
 *  - `input` 是有损展示串（单个字符串值截断 300 字符、整串上限 4096 字符），
 *    长任务书会被从中间切断，回解必然失败；
 *  - 模型调内置 `super-agent` 工具时漏掉 title 的载荷现在被拒绝（title 必填），
 *    宿主不派发、卡片给出字段级诊断 —— 不再回退 task 首行当标题。
 *
 * 宿主因此从**原始 args** 解析一次，把结构随快照下发（附件只给数量，本体不进
 * 快照 —— 陷阱 #27 纪律）。
 */
