import { describe, it, expect, vi } from "vitest";
import {
  applySessionUpdate,
  canStopSubAgent,
  backfillBlockIds,
  beginUserPrompt,
  completePrompt,
  estimateSessionUsage,
  estimateTokens,
  nextBlockId,
  reassignBlockIds,
  closeOpenSubAgents,
  markSubAgentStopped,
  parseTranscriptJsonl,
  parseNextStepSuggestions,
  setNextStepLoading,
} from "../shared/session-state";
import { initialSessionState, type Block, type SessionState } from "../shared/messages";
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

describe("SubAgent tree lifecycle (M5)", () => {
  const task = (id: string, agentId?: string, status: "pending" | "completed" = "pending"): SessionNotification => ({
    sessionId: "s1", update: { sessionUpdate: "tool_call_update", toolName: "task", toolCallId: id, status, agentId },
  });
  const chunk = (agentId: string, text = "hello"): SessionNotification => ({ sessionId: "default-session", update: { sessionUpdate: "agent_message_chunk", agentId, content: { type: "text", text } } });

  it("nests tasks under their caller and binds child agents FIFO across the whole tree", () => {
    const state = initialSessionState();
    applySessionUpdate(state, task("root"));
    applySessionUpdate(state, chunk("parent"));
    expect(applySessionUpdate(state, task("child-a", "parent"))).toBe(0);
    applySessionUpdate(state, task("child-b", "parent"));
    expect(applySessionUpdate(state, chunk("agent-a"))).toBe(0);
    applySessionUpdate(state, chunk("agent-b"));
    const root = state.blocks[0]!;
    if (root.kind !== "subagent") throw new Error("root");
    const children = root.entries.filter((b) => b.kind === "subagent");
    expect(children.map((c) => c.agentId)).toEqual(["agent-a", "agent-b"]);
    expect(applySessionUpdate(state, task("child-a", "parent", "completed"))).toBe(0);
    expect(children[0]!.status).toBe("completed");
    expect(children[1]!.status).toBe("pending");
    expect(root.status).toBe("pending");
  });

  it.each([false, true])("binds interleaved cards created at the same time (restored: %s)", (restored) => {
    const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
    try {
    const state = initialSessionState();
    applySessionUpdate(state, task("root1"));
    // parent1's output binds root1 before the parallel task is created.
    applySessionUpdate(state, chunk("parent1"));
    // root2 is created later at the top level.
    applySessionUpdate(state, task("root2"));
    // nested1 is created later still, under parent1.
    applySessionUpdate(state, task("nested1", "parent1"));

    if (restored) {
      state.blocks = JSON.parse(JSON.stringify(state.blocks)) as Block[];
      backfillBlockIds(state.blocks);
      reassignBlockIds(state.blocks);
    }
    // The first unbound card in global creation order is root2, not nested1.
    expect(applySessionUpdate(state, chunk("parent2"))).toBe(1);

    const root1 = state.blocks[0]!;
    const root2 = state.blocks[1]!;
    if (root1.kind !== "subagent" || root2.kind !== "subagent") throw new Error("expected root cards");
    const nested1 = root1.entries.find((block) => block.kind === "subagent");
    if (!nested1 || nested1.kind !== "subagent") throw new Error("expected nested1");
    expect(root2.agentId).toBe("parent2");
    expect(nested1.agentId).toBe("nested1");
    expect(root2.entries).toEqual([{ kind: "text", text: "hello", id: expect.any(String), tokens: expect.any(Number) }]);
    } finally {
      clock.mockRestore();
    }
  });

  it.each([
    ["bzz", "b100", 1],
    ["bzzzzzzzzzzzzzz", "b100000000000000", 1],
    [undefined, "b100", 0],
    ["legacy", "b100", 0],
    ["b100", "b100", 0],
  ] as const)("handles base36 boundaries and legacy ids (%s, %s)", (rootId, nestedId, index) => {
    const state = initialSessionState();
    applySessionUpdate(state, task("root1"));
    applySessionUpdate(state, chunk("parent1"));
    applySessionUpdate(state, task("root2"));
    applySessionUpdate(state, task("nested1", "parent1"));
    const root1 = state.blocks[0]!;
    const root2 = state.blocks[1]!;
    if (root1.kind !== "subagent" || root2.kind !== "subagent") throw new Error("roots");
    const nested = root1.entries.find((block) => block.kind === "subagent")!;
    root2.id = rootId;
    nested.id = nestedId;
    expect(applySessionUpdate(state, chunk("parent2"))).toBe(index);
    expect(index === 1 ? root2 : nested).toMatchObject({ agentId: "parent2" });
    expect(applySessionUpdate(state, chunk("last-agent"))).toBe(index === 1 ? 0 : 1);
  });

  it("sums every nested leaf once and records first-entry and terminal times", () => {
    const state = initialSessionState();
    const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
    applySessionUpdate(state, task("root"));
    expect(state.blocks[0]!.startedAt).toBeUndefined();
    applySessionUpdate(state, chunk("parent", "parent text"));
    applySessionUpdate(state, task("child", "parent"));
    clock.mockReturnValue(2000);
    applySessionUpdate(state, chunk("child-agent", "child text"));
    const root = state.blocks[0]!;
    if (root.kind !== "subagent") throw new Error("root");
    const child = root.entries.find((b) => b.kind === "subagent")!;
    expect(root.startedAt).toBe(1000);
    expect(child.startedAt).toBe(2000);
    expect(root.tokens).toBe(estimateTokens("parent text") + estimateTokens("child text"));
    expect(estimateSessionUsage(state.blocks).totalTokens).toBe(root.tokens);
    clock.mockReturnValue(3000);
    applySessionUpdate(state, task("child", "parent", "completed"));
    expect(child.completedAt).toBe(3000);
    clock.mockRestore();
  });

  it("recursively closes active descendants even under a terminal root, without inventing legacy duration", () => {
    const state = initialSessionState();
    applySessionUpdate(state, task("root"));
    applySessionUpdate(state, chunk("parent"));
    applySessionUpdate(state, task("child", "parent"));
    const root = state.blocks[0]!;
    if (root.kind !== "subagent") throw new Error("root");
    root.status = "completed";
    expect(closeOpenSubAgents(state.blocks, 5000)).toBe(0);
    const child = root.entries.find((b) => b.kind === "subagent")!;
    expect(child.status).toBe("failed");
    expect(child.startedAt).toBeUndefined();
    expect(child.completedAt).toBeUndefined();
  });

  it("validates session, streaming and active nested target before stop", () => {
    const state = initialSessionState();
    state.sessionId = "s1";
    state.status = "streaming";
    applySessionUpdate(state, task("root"));
    applySessionUpdate(state, chunk("parent"));
    applySessionUpdate(state, task("child", "parent"));
    expect(canStopSubAgent(state, "s1", "child")).toBe(true);
    expect(canStopSubAgent(state, "other", "child")).toBe(false);
    expect(canStopSubAgent(state, "s1", "missing")).toBe(false);
    state.status = "idle";
    expect(canStopSubAgent(state, "s1", "child")).toBe(false);
    state.status = "streaming";
    applySessionUpdate(state, task("child", "parent", "completed"));
    expect(canStopSubAgent(state, "s1", "child")).toBe(false);
  });

  it("markSubAgentStopped flags the card (and its subtree) as stopped, terminal", () => {
    const state = initialSessionState();
    state.sessionId = "s1";
    state.status = "streaming";
    applySessionUpdate(state, task("root"));
    applySessionUpdate(state, chunk("parent"));
    applySessionUpdate(state, task("child", "parent"));
    // give the child an entry (stamps startedAt) and a grandchild card
    applySessionUpdate(state, chunk("child"));
    applySessionUpdate(state, task("grand", "child"));
    const index = markSubAgentStopped(state, "child", 9000);
    // mutation index is the TOP-LEVEL owning card index (blockPatch anchor)
    expect(index).toBe(0);
    const root = state.blocks[0]!;
    if (root.kind !== "subagent") throw new Error("root");
    expect(root.stopped).toBeUndefined();
    expect(root.status).not.toBe("failed");
    expect(root.status).not.toBe("completed");
    const child = root.entries.find((b) => b.kind === "subagent")!;
    if (child.kind !== "subagent") throw new Error("child");
    expect(child.stopped).toBe(true);
    expect(child.status).toBe("failed");
    expect(child.completedAt).toBe(9000);
    const grand = child.entries.find((b) => b.kind === "subagent")!;
    if (grand.kind !== "subagent") throw new Error("grand");
    expect(grand.stopped).toBe(true);
    expect(grand.status).toBe("failed");
    // a stopped card is no longer a valid stop target
    expect(canStopSubAgent(state, "s1", "child")).toBe(false);
    // unknown agentId is a no-op
    expect(markSubAgentStopped(state, "missing")).toBeNull();
  });

  it("markSubAgentStopped keeps a completed card's status but flags stopped", () => {
    const state = initialSessionState();
    applySessionUpdate(state, task("root"));
    applySessionUpdate(state, task("root", undefined, "completed"));
    const index = markSubAgentStopped(state, "root");
    expect(index).toBe(0);
    const root = state.blocks[0]!;
    if (root.kind !== "subagent") throw new Error("root");
    expect(root.stopped).toBe(true);
    expect(root.status).toBe("completed");
  });

  it("stopped survives the transcript persist/restore round-trip", () => {
    const state = initialSessionState();
    applySessionUpdate(state, task("root"));
    markSubAgentStopped(state, "root");
    const restored = JSON.parse(JSON.stringify(state.blocks)) as typeof state.blocks;
    backfillBlockIds(restored);
    const root = restored[0]!;
    if (root.kind !== "subagent") throw new Error("root");
    expect(root.stopped).toBe(true);
    expect(root.status).toBe("failed");
  });
});

describe("SubAgent grouping (agentId)", () => {
  it("groups flat nested activity by the task interval (live wire shape, no agentId)", () => {
    const state: SessionState = initialSessionState();
    // Live 0.5.19 wire timeline (captured via ACP probe): task opens the
    // interval, nested read_file + "Agent started" text are flat top-level
    // updates, the task completed update closes it.
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "call_task", toolName: "task", title: "Launch agent(general-purpose): 读取 package.json 的 name", kind: "other", status: "pending" }));
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call_update", toolCallId: "call_task", toolName: "task", title: "Launch agent(general-purpose): 读取 package.json 的 name", kind: "other", status: "in_progress" }));
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "\n>️ general-purpose Agent started\n" } }));
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "call_read", toolName: "read_file", title: "Reading package.json", kind: "read", status: "pending" }));
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call_update", toolCallId: "call_read", toolName: "read_file", title: "Reading package.json", kind: "read", status: "completed" }));
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call_update", toolCallId: "call_task", toolName: "task", kind: "other", status: "completed" }));
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "子代理已调用 read_file" } }));

    // Exactly one top-level subagent card + one post-interval text block.
    expect(state.blocks.map((b) => b.kind)).toEqual(["subagent", "text"]);
    const sub = state.blocks[0]!;
    if (sub.kind !== "subagent") throw new Error("expected subagent");
    expect(sub.taskToolCallId).toBe("call_task");
    expect(sub.status).toBe("completed");
    // task 自身的 call/update 也在区间内 → entries: [task(tool), text, read_file(tool)]。
    // task 的 tool_call 与 tool_call_update 按 toolCallId 合并为一个 entry。
    expect(sub.entries.map((e) => e.kind)).toEqual(["tool", "text", "tool"]);
    expect(sub.entries[0]).toMatchObject({ kind: "tool", toolName: "task" });
    expect(sub.entries[1]).toMatchObject({ kind: "text" });
    expect(sub.entries[2]).toMatchObject({ kind: "tool", toolName: "read_file", status: "completed" });
  });

  it("opens a separate card per parallel task instead of merging into the open one", () => {
    // Parallel tasks (verified live): the main-session `task` tool_call
    // carries no agentId, and a second `task` arrives while the first card
    // is still in_progress. The old "any task update belongs to the open
    // interval" rule merged it into card 1 and card 2 never existed.
    const state: SessionState = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "task_a", toolName: "task", title: "Launch agent(explore-agent): 审查前端业务", kind: "other", status: "pending" }));
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "task_b", toolName: "task", title: "Launch agent(explore-agent): 审查后端业务", kind: "other", status: "pending" }));
    // Nested (agentId-less) flat activity goes to the newest open card…
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "r1", toolName: "read_file", title: "Reading a.ts", kind: "read", status: "completed" }));
    // …while each task's own completion matches by its OWN toolCallId,
    // even out of order (b finishes before a).
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call_update", toolCallId: "task_b", toolName: "task", kind: "other", status: "completed" }));
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call_update", toolCallId: "task_a", toolName: "task", kind: "other", status: "completed" }));

    expect(state.blocks.map((b) => b.kind)).toEqual(["subagent", "subagent"]);
    const [a, b] = state.blocks as [Extract<Block, { kind: "subagent" }>, Extract<Block, { kind: "subagent" }>];
    expect(a.taskToolCallId).toBe("task_a");
    expect(a.title).toContain("前端");
    expect(a.status).toBe("completed");
    expect(b.taskToolCallId).toBe("task_b");
    expect(b.title).toContain("后端");
    expect(b.status).toBe("completed");
    // r1 (agentId-less nested) rides the newest open card at the time (b);
    // card a's entries only ever saw its own spawning call.
    expect(a.entries.map((e) => e.kind)).toEqual(["tool"]);
    expect(b.entries.some((e) => e.kind === "tool" && (e as Extract<Block, { kind: "tool" }>).toolName === "task")).toBe(true);
  });

  it("adopts unbound cards FIFO so parallel adapter events hit the right card", () => {
    const state: SessionState = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "task_a", toolName: "task", title: "Launch agent(x): 任务甲", kind: "other", status: "in_progress" }));
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "task_b", toolName: "task", title: "Launch agent(x): 任务乙", kind: "other", status: "in_progress" }));
    // Adapter event for the FIRST agent (agents start in launch order).
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call",
        toolCallId: "nested_a1",
        toolName: "read_file",
        title: "Reading a.ts",
        kind: "read",
        status: "completed",
        agentId: "agent-1",
      } as SessionNotification["update"]),
    );
    const [a, b] = state.blocks as [Extract<Block, { kind: "subagent" }>, Extract<Block, { kind: "subagent" }>];
    expect(a.agentId).toBe("agent-1");
    expect(a.entries.some((e) => e.kind === "tool" && (e as Extract<Block, { kind: "tool" }>).toolCallId === "nested_a1")).toBe(true);
    expect(b.agentId).toBe("task_b");
    expect(b.entries).toHaveLength(0);
  });

  it("reads agentId from update._meta as a fallback", () => {
    const state: SessionState = initialSessionState();
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call",
        toolCallId: "n1",
        toolName: "read_file",
        title: "读取",
        kind: "read",
        status: "completed",
        _meta: { agentId: "meta-agent" },
      } as SessionNotification["update"]),
    );
    expect(state.blocks).toHaveLength(1);
    const sub = state.blocks[0]!;
    if (sub.kind !== "subagent") throw new Error("expected subagent");
    expect(sub.agentId).toBe("meta-agent");
    expect(sub.entries).toHaveLength(1);
  });

  it("groups sidechain JSONL lines into a SubAgent block on restore", () => {
    const jsonl = [
      JSON.stringify({ type: "user", message: { content: "修复限流器" } }),
      JSON.stringify({ type: "assistant", message: { content: [{ type: "tool_use", id: "tk1", name: "task", input: { description: "测试编写" } }] } }),
      JSON.stringify({ type: "user", isSidechain: true, message: { content: "为限流器写测试" } }),
      JSON.stringify({ type: "assistant", isSidechain: true, message: { content: [{ type: "tool_use", id: "s1", name: "write_file", input: { description: "写用例" } }] } }),
      JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "已完成" }] } }),
    ].join("\n");
    const { blocks } = parseTranscriptJsonl(jsonl);
    expect(blocks.map((b) => b.kind)).toEqual(["user", "subagent", "text"]);
    const sub = blocks[1]!;
    if (sub.kind !== "subagent") throw new Error("expected subagent");
    expect(sub.title).toBe("测试编写");
    expect(sub.status).toBe("completed");
    expect(sub.entries).toHaveLength(2);
    expect(sub.entries[0]).toMatchObject({ kind: "text", text: "为限流器写测试" });
    expect(sub.entries[1]).toMatchObject({ kind: "tool", toolName: "write_file", title: "写用例" });
  });
});

describe("closeOpenSubAgents (zombie interval after a killed turn)", () => {
  /** Open a flat-interval card and leave it non-terminal (CLI killed mid-task). */
  function openZombie(state: SessionState): void {
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "tool_call", toolCallId: "task-z", toolName: "task", title: "Launch agent(x): 修复", kind: "other", status: "in_progress" }),
    );
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "n-z", toolName: "read_file", title: "读", kind: "read", status: "completed" }));
  }

  it("completePrompt force-closes a non-terminal card and later events stay top-level", () => {
    const state: SessionState = initialSessionState();
    openZombie(state);
    expect(state.blocks).toHaveLength(1);

    const closedFrom = completePrompt(state, "cancelled");
    expect(closedFrom).toBe(0);
    const sub = state.blocks[0]!;
    if (sub.kind !== "subagent") throw new Error("expected subagent");
    expect(sub.status).toBe("failed");

    // The next turn must NOT be swallowed by the closed card.
    beginUserPrompt(state, "继续");
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "正常回复" } }));
    expect(state.blocks.map((b) => b.kind)).toEqual(["subagent", "user", "text"]);
    const after = state.blocks[0]!;
    if (after.kind === "subagent" && after.entries.some((e) => e.kind === "text")) {
      throw new Error("post-turn event leaked into the card");
    }
  });

  it("returns null when every card is already terminal (completed cards untouched)", () => {
    const state: SessionState = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "task-ok", toolName: "task", title: "任务", kind: "other", status: "in_progress" }));
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call_update", toolCallId: "task-ok", toolName: "task", kind: "other", status: "completed" }));
    expect(completePrompt(state, "end_turn")).toBeNull();
    const sub = state.blocks[0]!;
    if (sub.kind !== "subagent") throw new Error("expected subagent");
    expect(sub.status).toBe("completed");
  });

  it("closes multiple open cards and reports the LOWEST index", () => {
    const state: SessionState = initialSessionState();
    state.blocks.push(
      { kind: "text", text: "前置", id: nextBlockId() },
      { kind: "subagent", id: nextBlockId(), agentId: "a1", taskToolCallId: "t1", title: "一", status: "completed", agentType: null, entries: [] },
      { kind: "subagent", id: nextBlockId(), agentId: "a2", taskToolCallId: "t2", title: "二", status: "in_progress", agentType: null, entries: [] },
      { kind: "subagent", id: nextBlockId(), agentId: "a3", taskToolCallId: "t3", title: "三", status: "pending", agentType: null, entries: [] },
    );
    expect(closeOpenSubAgents(state.blocks)).toBe(2);
    expect(state.blocks.map((b) => (b.kind === "subagent" ? b.status : "-"))).toEqual(["-", "completed", "failed", "failed"]);
  });
});

describe("next-step suggestions", () => {
  it("parses a bare JSON array", () => {
    expect(parseNextStepSuggestions('["继续实现","运行测试"]')).toEqual(["继续实现", "运行测试"]);
  });

  it("unwraps a fenced JSON block with surrounding prose", () => {
    const raw = '好的：\n```json\n["查看改动", "补充测试"]\n```\n以上。';
    expect(parseNextStepSuggestions(raw)).toEqual(["查看改动", "补充测试"]);
  });

  it("falls back to numbered/bulleted lines and dedupes", () => {
    const raw = "1. 继续实现\n2. 运行测试\n- 继续实现\n3. 提交代码";
    expect(parseNextStepSuggestions(raw)).toEqual(["继续实现", "运行测试", "提交代码"]);
  });

  it("caps the list and drops overlong entries", () => {
    expect(parseNextStepSuggestions(JSON.stringify(["a", "b", "c", "d"]), 3)).toEqual(["a", "b", "c"]);
    expect(parseNextStepSuggestions(JSON.stringify(["x".repeat(121)]))).toEqual([]);
  });

  it("is cleared when a new user turn begins", () => {
    const state = initialSessionState();
    state.nextStepSuggestions = ["继续实现"];
    beginUserPrompt(state, "下一步做什么？");
    expect(state.nextStepSuggestions).toEqual([]);
  });

  it("publishes an in-flight flag for the composer's loading pill", () => {
    const state = initialSessionState();
    setNextStepLoading(state, true);
    expect(state.nextStepLoading).toBe(true);
    setNextStepLoading(state, false);
    expect(state.nextStepLoading).toBe(false);
  });

  it("clears the in-flight flag when a new user turn begins", () => {
    const state = initialSessionState();
    setNextStepLoading(state, true);
    beginUserPrompt(state, "下一步做什么？");
    expect(state.nextStepLoading).toBe(false);
  });
});

describe("委派工具调用的任务结构（superTasks）", () => {
  const dispatchArgs = { tasks: [{ title: "只读审查", task: "只读审查 src/panel/panel.ts" }] };

  it("从原始 args 解析出任务（title 必填，缺 title 的载荷不产生 superTasks）", () => {
    const state = initialSessionState();
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call",
        toolCallId: "tc-super",
        toolName: "super-agent",
        title: "Delegate 1 task",
        status: "pending",
        args: dispatchArgs,
      }),
    );
    const block = state.blocks[0];
    expect(block?.kind).toBe("tool");
    if (block?.kind !== "tool") return;
    expect(block.superTasks).toEqual([
      {
        title: "只读审查",
        task: "只读审查 src/panel/panel.ts",
        attachmentCount: 0,
      },
    ]);
  });

  it("tasks 与 actions 并存（conflict）：不产生 superTasks，块带参数冲突标记", () => {
    // 派发与动作互斥：宿主 parseSuperToolCall 把这种载荷判为 conflict 并整份
    // 拒绝（一条都不执行）。状态层不能只解析 tasks 半边，否则转录卡会把一次
    // 被宿主拒绝的调用画成「已派发」。
    const state = initialSessionState();
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call",
        toolCallId: "tc-super-conflict",
        toolName: "super-agent",
        title: "Delegate 1 task",
        status: "pending",
        args: {
          tasks: [{ title: "只读审查", task: "只读审查 src/panel/panel.ts" }],
          actions: [{ action: "retry", sessionId: "super-a1" }],
        },
      }),
    );
    const block = state.blocks[0];
    expect(block?.kind).toBe("tool");
    if (block?.kind !== "tool") return;
    expect(block.superTasks).toBeUndefined();
    expect(block.superTasksError).toContain("参数冲突");
    expect(block.superTasksError).toContain("tasks 与 actions");
  });

  it("缺 title 的载荷：不产生 superTasks，给出 title 必填的诊断", () => {
    const state = initialSessionState();
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call",
        toolCallId: "tc-super-bad",
        toolName: "super-agent",
        status: "pending",
        args: { tasks: [{ task: "整段任务描述被当标题" }] },
      }),
    );
    const block = state.blocks[0];
    expect(block?.kind).toBe("tool");
    if (block?.kind !== "tool") return;
    expect(block.superTasks).toBeUndefined();
    expect(block.superTasksError).toContain("title 必填");
  });

  it("附件只给数量，附件本体不进快照", () => {
    const state = initialSessionState();
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call",
        toolCallId: "tc-super",
        toolName: "super-agent",
        status: "pending",
        args: {
          tasks: [
            {
              title: "带附件",
              task: "做点事",
              attachments: ["a.png", { path: "C:/tmp/b.png", name: "b.png" }],
            },
          ],
        },
      }),
    );
    const block = state.blocks[0];
    if (block?.kind !== "tool") return;
    expect(block.superTasks?.[0]?.attachmentCount).toBe(2);
    expect(JSON.stringify(block.superTasks)).not.toContain("C:/tmp/b.png");
  });

  it("后续不带 args 的更新帧不会抹掉已解析的任务列表", () => {
    const state = initialSessionState();
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call_update",
        toolCallId: "tc-super",
        toolName: "super-agent",
        status: "in_progress",
        args: dispatchArgs,
      }),
    );
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call_update",
        toolCallId: "tc-super",
        toolName: "super-agent",
        status: "completed",
        content: [
          { type: "content", content: { type: "text", text: "Delegation request accepted." } },
        ],
      }),
    );
    const block = state.blocks[0];
    if (block?.kind !== "tool") return;
    expect(block.superTasks).toHaveLength(1);
    expect(block.superTasks?.[0]?.title).toBe("只读审查");
  });

  it("非委派工具不带该字段（热路径不做多余解析）", () => {
    const state = initialSessionState();
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call",
        toolCallId: "tc-other",
        toolName: "run_shell_command",
        status: "pending",
        args: { command: "Get-ChildItem" },
      }),
    );
    const block = state.blocks[0];
    if (block?.kind !== "tool") return;
    expect(block.superTasks).toBeUndefined();
  });

  it("派发类工具的载荷不可用时不编造任务（字段留空）", () => {
    const state = initialSessionState();
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call",
        toolCallId: "tc-bad",
        toolName: "super-agent",
        status: "pending",
        args: { tasks: [] },
      }),
    );
    const block = state.blocks[0];
    if (block?.kind !== "tool") return;
    expect(block.superTasks).toBeUndefined();
  });

  it("畸形条目 → superTasks 缺省，但 superTasksError 给出字段级原因", () => {
    const state = initialSessionState();
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call",
        toolCallId: "tc-malformed",
        toolName: "super-agent",
        status: "in_progress",
        // 实测形态：模型把 tasks[].task 写成字符串数组。
        args: { tasks: [["步骤1", "步骤2"]] },
      }),
    );
    const block = state.blocks[0];
    if (block?.kind !== "tool") return;
    expect(block.superTasks).toBeUndefined();
    expect(block.superTasksError).toContain("task 必须是字符串");
  });

  it("混合载荷 → 只有合法项进 superTasks，被忽略条目进 superTasksError", () => {
    const state = initialSessionState();
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call",
        toolCallId: "tc-mixed",
        toolName: "super-agent",
        status: "in_progress",
        args: { tasks: [{ title: "合法", task: "做这件事" }, { task: 42 }] },
      }),
    );
    const block = state.blocks[0];
    if (block?.kind !== "tool") return;
    expect(block.superTasks).toHaveLength(1);
    expect(block.superTasks?.[0]?.title).toBe("合法");
    expect(block.superTasksError).toContain("tasks[1].task 必须是字符串");
  });

  it("后续不带 args 的 completed 帧不会擦掉 superTasksError", () => {
    const state = initialSessionState();
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call_update",
        toolCallId: "tc-sticky-error",
        toolName: "super-agent",
        status: "in_progress",
        args: { tasks: [{ task: 123 }] },
      }),
    );
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call_update",
        toolCallId: "tc-sticky-error",
        toolName: "super-agent",
        status: "completed",
        content: [
          { type: "content", content: { type: "text", text: "Delegation request accepted." } },
        ],
      }),
    );
    const block = state.blocks[0];
    if (block?.kind !== "tool") return;
    expect(block.superTasks).toBeUndefined();
    expect(block.superTasksError).toContain("task 必须是字符串");
  });
});

/**
 * 子会话转录的 payload 释放（与 webview 主通道同口径）。
 *
 * SuperAgentManager 的子会话转录只活在宿主内存里（不落盘，归档只存记录），
 * 它复用 shared/messages 的 evictBlockPayloads + EVICT_KEEP_BLOCKS —— 与主
 * transcript 及 webview 侧 superTranscript 合并完全相同的窗口。这里固化宿主
 * 侧路径的纪律：先推完整载荷、再裁 host 内存旧块、双上限、保留最新轮次、
 * evicted 标记，以及重复 flush 的幂等性。
 */
