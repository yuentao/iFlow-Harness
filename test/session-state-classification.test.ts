import { describe, it, expect, vi } from "vitest";
import {
  applySessionUpdate,
  appendApprovalResolution,
  backfillBlockIds,
  beginUserPrompt,
  completePrompt,
  newSessionState,
  setPendingApproval,
  clearPendingApproval,
  closeOpenToolBlocks,
  markToolReverted,
  parseTranscriptJsonl,
  setPlanEntryStatus,
} from "../shared/session-state";
import { initialSessionState, type Block, type PlanEntryUi, type SessionState } from "../shared/messages";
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

describe("system status text classification", () => {
  it("flags CLI compression status lines as system text (no copy/regenerate)", () => {
    const state: SessionState = initialSessionState();
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "正在压缩..." } }),
    );
    expect(state.blocks).toHaveLength(1);
    const b = state.blocks[0]!;
    expect(b.kind).toBe("text");
    if (b.kind !== "text") throw new Error("expected text");
    expect(b.system).toBe(true);
  });

  it("flags the English CLI 'Compressing...' status line as system text", () => {
    const state: SessionState = initialSessionState();
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Compressing..." } }),
    );
    expect(state.blocks).toHaveLength(1);
    const b = state.blocks[0]!;
    if (b.kind !== "text") throw new Error("expected text");
    expect(b.system).toBe(true);
  });

  it("flags the U+2026 'Compressing…' ellipsis variant as system text", () => {
    const state: SessionState = initialSessionState();
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Compressing…" } }),
    );
    const b = state.blocks[0]!;
    if (b.kind !== "text") throw new Error("expected text");
    expect(b.system).toBe(true);
  });

  it("matches the English status line case-insensitively and tolerates leading whitespace", () => {
    const state: SessionState = initialSessionState();
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "  compressing...  " } }),
    );
    const b = state.blocks[0]!;
    if (b.kind !== "text") throw new Error("expected text");
    expect(b.system).toBe(true);
  });

  it("does not flag ordinary assistant text that merely mentions compressing", () => {
    const texts = [
      "Compressing the file now.",
      "I'll start Compressing... the archive in a moment.",
      "Compressing is a lossy operation.",
      "compressingHistory is an internal key.",
    ];
    for (const text of texts) {
      const state: SessionState = initialSessionState();
      applySessionUpdate(
        state,
        notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text } }),
      );
      const b = state.blocks[0]!;
      if (b.kind !== "text") throw new Error("expected text");
      expect(b.system).toBeUndefined();
    }
  });

  it("keeps the existing English status variants recognized", () => {
    const texts = [
      "Compressing chat history",
      "Compressing context to stay within token limits for gemini...",
      "Failed to compress chat history: stream timeout",
    ];
    for (const text of texts) {
      const state: SessionState = initialSessionState();
      applySessionUpdate(
        state,
        notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text } }),
      );
      const b = state.blocks[0]!;
      if (b.kind !== "text") throw new Error("expected text");
      expect(b.system).toBe(true);
    }
  });

  it("does not merge the English status line with the assistant reply that follows", () => {
    const state: SessionState = initialSessionState();
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Compressing..." } }),
    );
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Done — the file is smaller." } }),
    );
    expect(state.blocks).toHaveLength(2);
    const [sys, reply] = state.blocks as [Extract<Block, { kind: "text" }>, Extract<Block, { kind: "text" }>];
    expect(sys.system).toBe(true);
    expect(reply.system).toBeUndefined();
    expect(reply.text).toBe("Done — the file is smaller.");
  });

  it("flags compression failure lines as system text", () => {
    const state: SessionState = initialSessionState();
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "agent_message_chunk",
        content: { type: "text", text: "压缩聊天历史失败：生成数据错误: fetch failed" },
      }),
    );
    const b = state.blocks[0]!;
    if (b.kind !== "text") throw new Error("expected text");
    expect(b.system).toBe(true);
  });

  it("does not merge a leading status line with the assistant reply that follows", () => {
    const state: SessionState = initialSessionState();
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "正在压缩..." } }),
    );
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "好的，我来看下这个仓库。" } }),
    );
    expect(state.blocks).toHaveLength(2);
    const [sys, reply] = state.blocks as [Extract<Block, { kind: "text" }>, Extract<Block, { kind: "text" }>];
    expect(sys.system).toBe(true);
    expect(reply.system).toBeUndefined();
    expect(reply.text).toBe("好的，我来看下这个仓库。");
  });

  it("does not let normal reply text absorb a following status line", () => {
    const state: SessionState = initialSessionState();
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "我先分析代码。" } }),
    );
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "正在压缩..." } }),
    );
    expect(state.blocks).toHaveLength(2);
    const [reply, sys] = state.blocks as [Extract<Block, { kind: "text" }>, Extract<Block, { kind: "text" }>];
    expect(reply.system).toBeUndefined();
    expect(sys.system).toBe(true);
  });

  it("flags approval resolution notes as system text", () => {
    const state: SessionState = initialSessionState();
    appendApprovalResolution(state, "write_file", "已批准");
    const b = state.blocks[0]!;
    if (b.kind !== "text") throw new Error("expected text");
    expect(b.system).toBe(true);
    expect(b.text).toBe("*write_file — 已批准*");
  });

  it("classifies restored compression status lines as system text", () => {
    const jsonl = [
      JSON.stringify({ type: "user", message: { content: "压缩一下" } }),
      JSON.stringify({
        type: "assistant",
        message: { content: [{ type: "text", text: "压缩聊天历史失败：stream timeout" }] },
      }),
    ].join("\n");
    const { blocks } = parseTranscriptJsonl(jsonl);
    const b = blocks[1]!;
    if (b.kind !== "text") throw new Error("expected text");
    expect(b.system).toBe(true);
  });

  it("backfills the system flag on legacy persisted blocks", () => {
    const blocks = [
      { kind: "text", text: "正在压缩..." },
      { kind: "text", text: "*write_file — 已批准*" },
      { kind: "text", text: "普通回复 — 不是注记" },
      { kind: "text", text: "好的", system: false },
    ] as Block[];
    backfillBlockIds(blocks);
    const flags = blocks.map((b) => (b.kind === "text" ? b.system : undefined));
    expect(flags[0]).toBe(true);
    expect(flags[1]).toBe(true);
    expect(flags[2]).toBeUndefined();
    expect(flags[3]).toBe(false); // explicit value wins
  });
});

describe("stable block ids (P4)", () => {
  it("assigns unique non-empty ids to every live block", () => {
    const state: SessionState = initialSessionState();
    beginUserPrompt(state, "问题");
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "回答" } }));
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "t1", toolName: "read_file", title: "读", kind: "read", status: "pending" }));
    applySessionUpdate(state, notify({ sessionUpdate: "plan", entries: [{ content: "步骤" }] }));
    const ids = state.blocks.map((b) => b.id);
    expect(ids).toHaveLength(state.blocks.length);
    for (const id of ids) expect(id).toBeTruthy();
    expect(new Set(ids).size).toBe(ids.length); // all distinct
  });

  it("keeps the same id across tool_call_update upserts and reverts", () => {
    const state: SessionState = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "t1", toolName: "edit_file", title: "改", kind: "edit", status: "pending" }));
    const before = state.blocks[0]!;
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call_update", toolCallId: "t1", toolName: "edit_file", title: "改", kind: "edit", status: "completed" }));
    const after = state.blocks[0]!;
    // Upsert replaces the block object in place — the id must survive so the
    // React key (and memo anchor) stays stable across updates.
    expect(after.id).toBeTruthy();
    expect(after.id).toBe(before.id);
    markToolReverted(state, "t1");
    expect(state.blocks[0]!.id).toBe(before.id);
  });

  it("backfillBlockIds fills missing ids and keeps existing ones (recursing into subagents)", () => {
    const blocks: Block[] = [
      { kind: "text", text: "无 id 的旧块" },
      { kind: "tool", toolCallId: "t1", toolName: "x", title: "", toolKind: "read", status: "completed", output: "", locations: [], diff: null, id: "keep-me" },
      { kind: "subagent", agentId: "a", taskToolCallId: null, title: "子", status: "completed", agentType: null, entries: [{ kind: "text", text: "嵌套旧块" }] },
    ];
    backfillBlockIds(blocks);
    expect(blocks[0]!.id).toBeTruthy();
    expect(blocks[1]!.id).toBe("keep-me");
    const sub = blocks[2]!;
    if (sub.kind !== "subagent") throw new Error("expected subagent");
    expect(sub.id).toBeTruthy();
    expect(sub.entries[0]!.id).toBeTruthy();
  });

  it("parseTranscriptJsonl output carries ids", () => {
    const jsonl = [
      JSON.stringify({ type: "user", message: { content: "hi" } }),
      JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "hello" }] } }),
    ].join("\n");
    const { blocks } = parseTranscriptJsonl(jsonl);
    expect(blocks.map((b) => b.id)).toEqual([expect.any(String), expect.any(String)]);
    expect(blocks[0]!.id).not.toBe(blocks[1]!.id);
  });
});

describe("closeOpenToolBlocks (tool cards parked at 等待执行 by a killed turn)", () => {
  it("completePrompt force-closes pending/in_progress tool blocks as failed", () => {
    const state: SessionState = initialSessionState();
    // Wire shape of the residual state: the CLI stamps tool_call(pending) when
    // the functionCall streams, then settles the turn without ever sending a
    // terminal tool_call_update.
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "w-1", toolName: "write_file", title: "替换内容", kind: "edit", status: "pending" }));
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "x-1", toolName: "exit_plan_mode", title: "退出计划", kind: "other", status: "pending" }));
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "r-1", toolName: "read_file", title: "读", kind: "read", status: "completed" }));
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "g-1", toolName: "glob", title: "找", kind: "search", status: "in_progress" }));

    const closedFrom = completePrompt(state, "end_turn");
    expect(closedFrom).toBe(0);
    const statuses = state.blocks.map((b) => (b.kind === "tool" ? b.status : "-"));
    expect(statuses).toEqual(["failed", "failed", "completed", "failed"]);
  });

  it("returns null when every tool block is already terminal", () => {
    const state: SessionState = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "r-ok", toolName: "read_file", title: "读", kind: "read", status: "completed" }));
    expect(closeOpenToolBlocks(state.blocks)).toBeNull();
    expect(completePrompt(state, "end_turn")).toBeNull();
  });

  it("recurses into SubAgent entries and reports the owning card's index", () => {
    const state: SessionState = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "task-1", toolName: "task", title: "任务", kind: "other", status: "in_progress" }));
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "tool_call", toolCallId: "n-pend", toolName: "write_file", title: "写", kind: "edit", status: "pending" }, "agent-1"),
    );
    const closedFrom = completePrompt(state, "cancelled");
    expect(closedFrom).toBe(0);
    const sub = state.blocks[0]!;
    if (sub.kind !== "subagent") throw new Error("expected subagent");
    expect(sub.status).toBe("failed");
    const nested = sub.entries.find((b) => b.kind === "tool");
    if (nested?.kind !== "tool") throw new Error("expected nested tool");
    expect(nested.status).toBe("failed");
  });
});

describe("todo tool unification (single TaskList card)", () => {
  it("suppresses todo_write tool cards — the CLI's plan update is the single representation", () => {
    const state = initialSessionState();
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "tool_call", toolCallId: "tw1", toolName: "todo_write", title: "Updating todos", status: "in_progress" }),
    );
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "tool_call_update", toolCallId: "tw1", toolName: "todo_write", title: "Updating todos", status: "completed" }),
    );
    expect(state.blocks).toEqual([]);
    // The plan update the CLI sends right after the completed update
    // (bundle: handleTodoWriteToolResult) renders the unified TaskList card.
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "plan", entries: [{ content: "步骤一", status: "in_progress", priority: "high" }] }),
    );
    expect(state.blocks.map((b) => b.kind)).toEqual(["plan"]);
  });

  it("suppresses every todo naming variant and todo_read bookkeeping", () => {
    const state = initialSessionState();
    const names = ["TodoWrite", "todo-write", "todowrite", "todo_read", "TodoRead", "todo-read", "todo_update"];
    names.forEach((toolName, i) => {
      expect(
        applySessionUpdate(state, notify({ sessionUpdate: "tool_call_update", toolCallId: `t${i}`, toolName, status: "completed" })),
      ).toBeNull();
    });
    expect(state.blocks).toEqual([]);
  });

  it("upserts repeated plan updates into one TaskList within the same turn", () => {
    const state = initialSessionState();
    state.blocks.push({ kind: "user", text: "开始" });
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "plan", entries: [{ content: "步骤一", status: "pending" }] }),
    );
    const index = applySessionUpdate(
      state,
      notify({
        sessionUpdate: "plan",
        entries: [
          { content: "步骤一", status: "completed" },
          { content: "步骤二", status: "in_progress" },
        ],
      }),
    );

    expect(state.blocks.filter((b) => b.kind === "plan")).toHaveLength(1);
    expect(index).toBe(1);
    const plan = state.blocks[1]!;
    if (plan.kind !== "plan") throw new Error("expected plan");
    expect(plan.entries.map((e) => e.status)).toEqual(["completed", "in_progress"]);
  });

  it("starts a new TaskList after a new user turn", () => {
    const state = initialSessionState();
    state.blocks.push({ kind: "user", text: "第一轮" });
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "plan", entries: [{ content: "旧步骤", status: "completed" }] }),
    );
    state.blocks.push({ kind: "user", text: "第二轮" });
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "plan", entries: [{ content: "新步骤", status: "pending" }] }),
    );

    const plans = state.blocks.filter((b) => b.kind === "plan");
    expect(plans).toHaveLength(2);
    const latest = plans[1]!;
    if (latest.kind !== "plan") throw new Error("expected plan");
    expect(latest.entries[0]?.content).toBe("新步骤");
  });

  it("collapses repeated restored todo_write snapshots per turn", () => {
    const jsonl = [
      JSON.stringify({ type: "user", message: { content: "开始" } }),
      JSON.stringify({
        type: "assistant",
        message: {
          content: [
            {
              type: "tool_use",
              id: "tw1",
              name: "todo_write",
              input: { todos: [{ task: "步骤一", status: "pending" }] },
            },
            {
              type: "tool_use",
              id: "tw2",
              name: "todo_write",
              input: { todos: [{ task: "步骤一", status: "completed" }] },
            },
          ],
        },
      }),
    ].join("\n");
    const { blocks } = parseTranscriptJsonl(jsonl);
    expect(blocks.map((b) => b.kind)).toEqual(["user", "plan"]);
    const plan = blocks[1]!;
    if (plan.kind !== "plan") throw new Error("expected plan");
    expect(plan.entries).toEqual([
      { content: "步骤一", status: "completed", priority: "low" },
    ]);
  });

  it("keeps non-todo tool cards untouched", () => {
    const state = initialSessionState();
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "tool_call_update", toolCallId: "r1", toolName: "read_file", title: "Reading a.ts", status: "completed" }),
    );
    expect(state.blocks.map((b) => b.kind)).toEqual(["tool"]);
  });

  it("restores todo_write from CLI jsonl as a TaskList (plan) block and drops todo_read", () => {
    const jsonl = [
      JSON.stringify({ type: "user", message: { content: "开始" } }),
      JSON.stringify({
        type: "assistant",
        message: {
          content: [
            {
              type: "tool_use",
              id: "tu1",
              name: "todo_write",
              input: {
                todos: [
                  { id: "1", task: "写代码", status: "in_progress", priority: "high" },
                  { id: "2", task: "写测试", status: "pending" },
                ],
              },
            },
          ],
        },
      }),
      JSON.stringify({ type: "assistant", message: { content: [{ type: "tool_use", id: "tu2", name: "todo_read", input: {} }] } }),
    ].join("\n");
    const { blocks } = parseTranscriptJsonl(jsonl);
    expect(blocks.map((b) => b.kind)).toEqual(["user", "plan"]);
    const plan = blocks[1]!;
    if (plan.kind !== "plan") throw new Error("expected plan");
    expect(plan.entries).toEqual([
      { content: "写代码", status: "in_progress", priority: "high" },
      { content: "写测试", status: "pending", priority: "low" },
    ]);
  });

  it("unifies todo calls inside restored sidechain (SubAgent) runs", () => {
    const jsonl = [
      JSON.stringify({ type: "assistant", message: { content: [{ type: "tool_use", id: "task1", name: "task", input: { description: "Task: 检查" } }] } }),
      JSON.stringify({ type: "user", isSidechain: true, message: { content: "做子任务" } }),
      JSON.stringify({
        type: "assistant",
        isSidechain: true,
        message: { content: [{ type: "tool_use", id: "tw9", name: "todo_write", input: { todos: [{ task: "子任务步骤", status: "completed" }] } }] },
      }),
    ].join("\n");
    const { blocks } = parseTranscriptJsonl(jsonl);
    expect(blocks.map((b) => b.kind)).toEqual(["subagent"]);
    const sub = blocks[0]!;
    if (sub.kind !== "subagent") throw new Error("expected subagent");
    expect(sub.entries.map((b) => b.kind)).toEqual(["text", "plan"]);
  });
});

describe("task list ticking (user-side progress)", () => {
  /** Build a TaskList card for the current turn from a CLI plan update. */
  function seedTaskList(state: SessionState, entries: PlanEntryUi[]): void {
    beginUserPrompt(state, "go");
    applySessionUpdate(state, notify({ sessionUpdate: "plan", entries }));
  }

  it("toggling flips pending↔completed and leaves in_progress untouched", () => {
    const state = initialSessionState();
    seedTaskList(state, [
      { content: "A", status: "pending" },
      { content: "B", status: "in_progress" },
    ]);
    const plan = state.blocks[1]!;
    if (plan.kind !== "plan" || !plan.id) throw new Error("expected plan with id");
    const id = plan.id;

    expect(setPlanEntryStatus(state.blocks, id, 0)).toBe(1);
    let after = state.blocks[1]!;
    if (after.kind !== "plan") throw new Error("expected plan");
    expect(after.entries[0]!.status).toBe("completed");

    // in_progress is the agent's claim — a user click is dropped.
    expect(setPlanEntryStatus(state.blocks, id, 1)).toBeNull();

    // untick flips back
    setPlanEntryStatus(state.blocks, id, 0);
    after = state.blocks[1]!;
    if (after.kind !== "plan") throw new Error("expected plan");
    expect(after.entries[0]!.status).toBe("pending");
  });

  it("stale block ids and out-of-range indices drop silently", () => {
    const state = initialSessionState();
    seedTaskList(state, [{ content: "A", status: "pending" }]);
    expect(setPlanEntryStatus(state.blocks, "missing-id", 0)).toBeNull();
    const plan = state.blocks[1]!;
    if (plan.kind !== "plan" || !plan.id) throw new Error("expected plan with id");
    expect(setPlanEntryStatus(state.blocks, plan.id, 99)).toBeNull();
  });
});

describe("approval flow (M2)", () => {
  it("initial state has no pending approval", () => {
    expect(initialSessionState().pendingApproval).toBeNull();
  });

  it("set/clear pending approval round-trips", () => {
    const state = initialSessionState();
    setPendingApproval(state, {
      id: "ap-1",
      toolName: "write_file",
      title: "Write x",
      toolKind: "edit",
      locations: [],
      options: [{ optionId: "o1", name: "Allow", kind: "allow_once" }],
      deadline: Date.now() + 5 * 60_000,
      timeoutMs: 5 * 60_000,
    });
    expect(state.pendingApproval?.id).toBe("ap-1");
    expect(state.pendingApproval?.deadline).toBeGreaterThan(Date.now());
    expect(state.pendingApproval?.timeoutMs).toBe(5 * 60_000);
    expect(clearPendingApproval(state, "wrong-id")).toBe(false);
    expect(state.pendingApproval?.id).toBe("ap-1");
    expect(clearPendingApproval(state, "ap-1")).toBe(true);
    expect(state.pendingApproval).toBeNull();
  });

  it("newSessionState starts with no pending approval", () => {
    const state = initialSessionState();
    setPendingApproval(state, {
      id: "ap-1",
      toolName: "x",
      title: null as unknown as string,
      toolKind: "edit",
      locations: [],
      options: [],
      deadline: Date.now() + 60_000,
      timeoutMs: 60_000,
    });
    expect(newSessionState(state).pendingApproval).toBeNull();
  });
});

describe("markToolReverted (M2)", () => {
  it("marks the matching tool block as reverted without faking a failure (C4)", () => {
    const state = initialSessionState();
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call_update",
        toolCallId: "t1",
        toolName: "edit_file",
        kind: "edit",
        status: "completed",
        content: [{ type: "diff", path: "a.ts", oldText: "old", newText: "new" }],
      }),
    );
    expect(markToolReverted(state, "t1")).toBe(0);
    const tool = state.blocks[0]!;
    // C4: the tool SUCCEEDED — its change was undone. `reverted` is the
    // marker; `status` stays "completed" so it never reads as a failure in
    // SubAgent cards (whose terminal status is driven only by the spawning
    // task call).
    expect(tool.kind === "tool" && tool.status).toBe("completed");
    expect(tool.kind === "tool" && tool.reverted).toBe(true);
    expect(tool.kind === "tool" && tool.output).toContain("已回退");
  });

  it("clears the reverted marker when a new diff arrives for the same tool", () => {
    const state = initialSessionState();
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call_update",
        toolCallId: "t1",
        toolName: "edit_file",
        kind: "edit",
        status: "completed",
        content: [{ type: "diff", path: "a.ts", oldText: "old", newText: "new" }],
      }),
    );
    expect(markToolReverted(state, "t1")).toBe(0);
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call_update",
        toolCallId: "t1",
        toolName: "edit_file",
        kind: "edit",
        status: "completed",
        content: [{ type: "diff", path: "a.ts", oldText: "new", newText: "newer" }],
      }),
    );
    const tool = state.blocks[0]!;
    expect(tool.kind === "tool" && tool.reverted).toBe(false);
    expect(tool.kind === "tool" && tool.diff?.newText).toBe("newer");
  });

  it("returns null for unknown toolCallId", () => {
    const state = initialSessionState();
    expect(markToolReverted(state, "nope")).toBeNull();
  });
});

describe("/init CLI info line classification", () => {
  const infoLines = [
    "AGENTS.md 已存在。正在读取当前内容并分析项目以进行优化。",
    "IFLOW.md 已存在。正在读取当前内容并分析项目以进行优化。",
    "AGENTS.md already exists. Reading current content and analyzing project to optimize it.",
    "Empty IFLOW.md created. Now analyzing the project to populate it.",
  ];

  it.each(infoLines)("tags %s as an init-index status block", (text) => {
    const state = initialSessionState();
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text } }),
    );
    expect(state.blocks).toHaveLength(1);
    const b = state.blocks[0]!;
    if (b.kind !== "text") throw new Error("expected text");
    expect(b.system).toBe(true);
    expect(b.systemKind).toBe("init-index");
  });

  it("does not merge the init info line with the assistant reply that follows", () => {
    const state = initialSessionState();
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "agent_message_chunk",
        content: { type: "text", text: "AGENTS.md 已存在。正在读取当前内容并分析项目以进行优化。" },
      }),
    );
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "让我先看看项目结构。" } }),
    );
    expect(state.blocks).toHaveLength(2);
    const [status, reply] = state.blocks as [Extract<Block, { kind: "text" }>, Extract<Block, { kind: "text" }>];
    expect(status.systemKind).toBe("init-index");
    expect(reply.system).toBeUndefined();
    expect(reply.text).toBe("让我先看看项目结构。");
  });

  it("backfills systemKind on restored pre-classification transcripts", () => {
    const state = initialSessionState();
    state.blocks.push({ kind: "text", text: "AGENTS.md 已存在。正在读取当前内容并分析项目以进行优化。" } as Block);
    backfillBlockIds(state.blocks);
    const b = state.blocks[0]!;
    if (b.kind !== "text") throw new Error("expected text");
    expect(b.system).toBe(true);
    expect(b.systemKind).toBe("init-index");
  });
});
