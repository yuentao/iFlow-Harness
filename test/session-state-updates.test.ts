import { describe, it, expect, vi } from "vitest";
import {
  applySessionUpdate,
  backfillBlockIds,
  beginUserPrompt,
  completePrompt,
  dropSessionUpdate,
  formatToolInput,
  newSessionState,
  nextBlockId,
  reassignBlockIds,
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

describe("applySessionUpdate", () => {
  it("groups a task tool_call + nested agentId updates into one subagent block", () => {
    const state: SessionState = initialSessionState();
    // Spawning task tool_call arrives WITHOUT an agentId.
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "tool_call", toolCallId: "task-1", toolName: "task", title: "测试编写", kind: "other", status: "in_progress" }),
    );
    expect(state.blocks).toHaveLength(1);
    expect(state.blocks[0]).toMatchObject({ kind: "subagent", taskToolCallId: "task-1", title: "测试编写", status: "in_progress", agentId: "task-1" });
    // Nested updates carry the real agentId and must land inside the card.
    applySessionUpdate(
      state,
      { sessionId: "s1", agentId: "agent-9", update: { sessionUpdate: "tool_call", toolCallId: "n1", toolName: "read_file", title: "读取文件", kind: "read", status: "completed" } },
    );
    applySessionUpdate(
      state,
      { sessionId: "s1", agentId: "agent-9", update: { sessionUpdate: "tool_call", toolCallId: "n2", toolName: "write_file", title: "写测试", kind: "edit", status: "in_progress" } },
    );
    expect(state.blocks).toHaveLength(1); // no top-level leakage
    const sub = state.blocks[0]!;
    if (sub.kind !== "subagent") throw new Error("expected subagent");
    expect(sub.agentId).toBe("agent-9"); // rebound from toolCallId key
    expect(sub.entries).toHaveLength(2);
    expect(sub.entries[0]).toMatchObject({ kind: "tool", toolName: "read_file", status: "completed" });
  });

  it("marks the subagent completed when the spawning tool_call completes", () => {
    const state: SessionState = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "task-2", toolName: "task", title: "重构", kind: "other", status: "in_progress" }));
    applySessionUpdate(
      state,
      { sessionId: "s1", agentId: "agent-a", update: { sessionUpdate: "tool_call", toolCallId: "task-2", toolName: "task", kind: "other", status: "completed" } },
    );
    const sub = state.blocks[0]!;
    if (sub.kind !== "subagent") throw new Error("expected subagent");
    expect(sub.status).toBe("completed");
  });

  it("keeps the interval open after a nested tool failure (flat strategy)", () => {
    const state: SessionState = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "call_task", toolName: "task", title: "Launch agent(x): 修复", kind: "other", status: "in_progress" }));
    // Nested tool fails...
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "call_bad", toolName: "run_command", title: "Running cmd", kind: "execute", status: "in_progress" }));
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call_update", toolCallId: "call_bad", toolName: "run_command", kind: "execute", status: "failed" }));
    // ...but the subagent keeps running: later events must stay inside the card.
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "call_retry", toolName: "run_command", title: "Retrying", kind: "execute", status: "in_progress" }));
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "重试中" } }));
    expect(state.blocks).toHaveLength(1);
    const sub = state.blocks[0]!;
    if (sub.kind !== "subagent") throw new Error("expected subagent");
    expect(sub.status).toBe("in_progress"); // not "failed" — the subagent may recover
    expect(sub.entries.map((e) => e.kind)).toEqual(["tool", "tool", "text"]);
    // Spawning task call closes the interval normally — no duplicate card.
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call_update", toolCallId: "call_task", toolName: "task", kind: "other", status: "completed" }));
    expect(state.blocks).toHaveLength(1);
    if (sub.kind !== "subagent") throw new Error("expected subagent");
    expect(sub.status).toBe("completed");
  });

  it("keeps the card in_progress after a nested tool failure (agentId strategy)", () => {
    const state: SessionState = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "task-3", toolName: "task", title: "测试", kind: "other", status: "in_progress" }));
    applySessionUpdate(state, { sessionId: "s1", agentId: "agent-b", update: { sessionUpdate: "tool_call", toolCallId: "n3", toolName: "edit_file", title: "改", kind: "edit", status: "failed" } });
    const sub = state.blocks[0]!;
    if (sub.kind !== "subagent") throw new Error("expected subagent");
    expect(sub.status).toBe("in_progress");
  });

  it("synthesizes a subagent card for agentId events without a task tool_call", () => {
    const state: SessionState = initialSessionState();
    applySessionUpdate(
      state,
      { sessionId: "s1", agentId: "agent-x", update: { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "子任务进行中" } } },
    );
    expect(state.blocks).toHaveLength(1);
    const sub = state.blocks[0]!;
    if (sub.kind !== "subagent") throw new Error("expected subagent");
    expect(sub.agentId).toBe("agent-x");
    expect(sub.entries).toHaveLength(1);
    expect(sub.entries[0]).toMatchObject({ kind: "text", text: "子任务进行中" });
  });

  it("keeps top-level tool blocks unaffected when no agentId is present", () => {
    const state: SessionState = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "t1", toolName: "read_file", title: "x", kind: "read", status: "completed" }));
    expect(state.blocks[0]).toMatchObject({ kind: "tool", toolCallId: "t1" });
  });

  it("groups nested events carrying update.agentId (real CLI 0.5.19 wire shape)", () => {
    // Wire shape (verified in the CLI bundle): the SubAgent adapter pushes
    // {sessionId:"default-session", update:{…, agentId}} — the agentId rides
    // the UPDATE, not the notification. Regression guard for the shape the
    // extension actually receives in production.
    const state: SessionState = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "task-w", toolName: "task", title: "Launch agent(explore-agent): 探索", kind: "other", status: "in_progress" }));
    const nested = (update: SessionNotification["update"]): SessionNotification => ({
      sessionId: "default-session",
      update: { ...update, agentId: "agent-w" } as SessionNotification["update"],
    });
    applySessionUpdate(state, nested({ sessionUpdate: "tool_call", toolCallId: "n-w1", toolName: "read_file", title: "Reading a.ts", kind: "read", status: "pending" }));
    applySessionUpdate(state, nested({ sessionUpdate: "tool_call_update", toolCallId: "n-w1", toolName: "read_file", kind: "read", status: "completed" }));
    applySessionUpdate(state, nested({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "探索中" } }));
    expect(state.blocks).toHaveLength(1); // no top-level leakage
    const sub = state.blocks[0]!;
    if (sub.kind !== "subagent") throw new Error("expected subagent");
    expect(sub.agentId).toBe("agent-w"); // adopted from the open interval
    expect(sub.entries.map((e) => e.kind)).toEqual(["tool", "text"]);
    expect(sub.entries[0]).toMatchObject({ toolName: "read_file", status: "completed" });
  });
});

describe("applySessionUpdate", () => {
  it("merges consecutive agent_message_chunks into one text block", () => {
    const state: SessionState = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Hello " } }));
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "world" } }));
    expect(state.blocks).toHaveLength(1);
    expect(state.blocks[0]).toMatchObject({ kind: "text", text: "Hello world" });
  });

  it("starts a new text block after a thought interleaves", () => {
    const state = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "part1" } }));
    applySessionUpdate(state, notify({ sessionUpdate: "agent_thought_chunk", content: { type: "text", text: "hmm" } }));
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "part2" } }));
    expect(state.blocks.map((b) => b.kind)).toEqual(["text", "thought", "text"]);
  });

  it("upserts tool blocks by toolCallId without duplicating", () => {
    const state = initialSessionState();
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call",
        toolCallId: "t1",
        toolName: "replace",
        title: "Editing a.ts",
        kind: "edit",
        status: "pending",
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
    expect(state.blocks).toHaveLength(1);
    const tool = state.blocks[0]!;
    expect(tool).toMatchObject({ kind: "tool", toolCallId: "t1", status: "completed", output: "done" });
  });

  it("keeps first tool output if update has empty output", () => {
    const state = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "t1", toolName: "x", status: "pending" }));
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call_update",
        toolCallId: "t1",
        status: "completed",
        content: [{ type: "content", content: { type: "text", text: "result" } }],
      }),
    );
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call_update", toolCallId: "t1", status: "completed" }));
    expect(state.blocks[0]).toMatchObject({ output: "result" });
  });

  it("streams a running shell command's output through in_progress updates", () => {
    const state = initialSessionState();
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call",
        toolCallId: "sh1",
        toolName: "run_shell_command",
        kind: "execute",
        status: "in_progress",
        args: { command: "npm run webview:serve" },
      }),
    );
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call_update",
        toolCallId: "sh1",
        status: "in_progress",
        content: [{ type: "content", content: { type: "text", text: "VITE v8 ready" } }],
      }),
    );
    expect(state.blocks[0]).toMatchObject({ status: "in_progress", output: "VITE v8 ready" });
    // Every live frame carries the cumulative tail, not a delta — replace it.
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call_update",
        toolCallId: "sh1",
        status: "in_progress",
        content: [
          { type: "content", content: { type: "text", text: "VITE v8 ready\nLocal: http://localhost:5173/" } },
        ],
      }),
    );
    expect(state.blocks[0]).toMatchObject({
      status: "in_progress",
      output: "VITE v8 ready\nLocal: http://localhost:5173/",
    });
  });

  it("drops a live in_progress frame that lands after the terminal update", () => {
    const state = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "sh1", toolName: "run_shell_command", kind: "execute", status: "pending" }));
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call_update",
        toolCallId: "sh1",
        status: "completed",
        content: [{ type: "content", content: { type: "text", text: "full output" } }],
      }),
    );
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call_update",
        toolCallId: "sh1",
        status: "in_progress",
        content: [{ type: "content", content: { type: "text", text: "late tail" } }],
      }),
    );
    expect(state.blocks[0]).toMatchObject({ status: "completed", output: "full output" });
  });

  it("captures the shell command from tool args into input", () => {
    const state = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "tool_call", toolCallId: "sh1", toolName: "run_shell_command", kind: "execute", status: "pending" }));
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call_update",
        toolCallId: "sh1",
        status: "in_progress",
        args: { command: "npm run build", description: "Build" },
      }),
    );
    expect(state.blocks[0]).toMatchObject({ input: "npm run build" });
    // completion update carries no args — the captured command must survive.
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "tool_call_update", toolCallId: "sh1", status: "completed", content: [{ type: "content", content: { type: "text", text: "ok" } }] }),
    );
    expect(state.blocks[0]).toMatchObject({ input: "npm run build", output: "ok" });
  });

  it("captures non-shell tool args as compact JSON in input", () => {
    const state = initialSessionState();
    applySessionUpdate(
      state,
      notify({
        sessionUpdate: "tool_call_update",
        toolCallId: "s1",
        toolName: "search_file_content",
        status: "in_progress",
        args: { pattern: "foo", path: "/tmp" },
      }),
    );
    expect(state.blocks[0]).toMatchObject({ input: JSON.stringify({ pattern: "foo", path: "/tmp" }) });
  });

  it("formatToolInput: extracts command, compacts JSON, truncates, and drops empties", () => {
    expect(formatToolInput({ command: "ls -la" })).toBe("ls -la");
    expect(formatToolInput({ pattern: "x" })).toBe('{"pattern":"x"}');
    expect(formatToolInput(null)).toBeNull();
    expect(formatToolInput(undefined)).toBeNull();
    expect(formatToolInput({})).toBeNull();
    expect(formatToolInput("raw text")).toBe("raw text");
    // a whole-file content payload must be truncated, never passed through whole
    const big = formatToolInput({ path: "a.ts", content: "x".repeat(10_000) });
    expect(big).not.toBeNull();
    expect(big!.length).toBeLessThan(1_000);
    expect(big).toContain("…");
  });

  it("appends plan blocks and command updates", () => {
    const state = initialSessionState();
    applySessionUpdate(state, notify({ sessionUpdate: "plan", entries: [{ content: "step", status: "in_progress" }] }));
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "available_commands_update", availableCommands: [{ name: "init" }] }),
    );
    expect(state.blocks[0]).toMatchObject({ kind: "plan" });
    expect(state.commands).toEqual([{ name: "init" }]);
  });

  it("updates current mode through modes object", () => {
    const state = initialSessionState();
    state.modes = { currentModeId: "default", availableModes: [{ id: "yolo", name: "YOLO" }] };
    applySessionUpdate(state, notify({ sessionUpdate: "current_mode_update", currentModeId: "yolo" }));
    expect(state.modes?.currentModeId).toBe("yolo");
  });
});

describe("host-level transitions", () => {
  it("user → streaming → idle lifecycle", () => {
    const state = initialSessionState();
    expect(state.status).toBe("connecting");
    beginUserPrompt(state, "hi");
    expect(state.status).toBe("streaming");
    expect(state.blocks.at(-1)).toMatchObject({ kind: "user", text: "hi" });
    completePrompt(state, "end_turn");
    expect(state.status).toBe("idle");
    expect(state.stopReason).toBe("end_turn");
  });

  it("newSessionState preserves meta but clears transcript", () => {
    const state = initialSessionState();
    state.modes = { currentModeId: "smart", availableModes: [] };
    state.models = [{ id: "m1", name: "M1" }];
    state.currentModelId = "m1";
    state.commands = [{ name: "init" }];
    beginUserPrompt(state, "old stuff");
    const fresh = newSessionState(state);
    expect(fresh.blocks).toHaveLength(0);
    expect(fresh.sessionId).toBeNull();
    expect(fresh.modes?.currentModeId).toBe("smart");
    expect(fresh.models).toEqual([{ id: "m1", name: "M1" }]);
    expect(fresh.currentModelId).toBe("m1");
    expect(fresh.commands).toEqual([{ name: "init" }]);
  });

  it("newSessionState preserves connection status (no connecting flash)", () => {
    const state = initialSessionState();
    state.status = "idle"; // connected, then user clicks 新会话
    const fresh = newSessionState(state);
    expect(fresh.status).toBe("idle");
    expect(fresh.pendingApproval).toBeNull();
  });

  it("newSessionState preserves auth state incl. profile list", () => {
    const state = initialSessionState();
    state.auth = {
      authenticated: true,
      needsSetup: false,
      saved: { baseUrl: "https://x", modelName: "m", keyTail: "…1234" },
      profiles: [{ name: "BUZZ", baseUrl: "https://x", modelName: "m", keyTail: "…1234", active: true }],
      onboardingDismissed: false,
    };
    const fresh = newSessionState(state);
    expect(fresh.auth).toEqual(state.auth);
  });
});

describe("dropSessionUpdate guard (leak prevention)", () => {
  const base = { status: "streaming" as const, restoring: false, resetting: false };

  it("drops a foreign-session update on an active session", () => {
    expect(dropSessionUpdate({ ...base, sessionId: "OLD", storeSessionId: "NEW" })).toBe(true);
  });

  it("accepts an update addressed to the store's own session", () => {
    expect(dropSessionUpdate({ ...base, sessionId: "S1", storeSessionId: "S1" })).toBe(false);
  });

  it("drops EVERYTHING foreign during the reset window — including sessionId-less updates", () => {
    // Store sessionId is null while 新会话 runs; the abandoned turn's
    // stragglers (with or without a sessionId) must all drop.
    expect(dropSessionUpdate({ ...base, resetting: true, sessionId: "OLD", storeSessionId: null })).toBe(true);
    expect(dropSessionUpdate({ ...base, resetting: true, sessionId: null, storeSessionId: null })).toBe(true);
  });

  it("accepts an own-session update during the reset window (late sessionStarted tail)", () => {
    expect(dropSessionUpdate({ ...base, resetting: true, sessionId: "NEW", storeSessionId: "NEW" })).toBe(false);
  });

  it("drops sessionId-less updates unless a turn is verifiably in flight on the own session", () => {
    // In-flight on the own session: accept (defensive CLI omitting sessionId).
    expect(dropSessionUpdate({ ...base, sessionId: null, storeSessionId: "S1", status: "streaming" })).toBe(false);
    // Idle session (turn already settled): stragglers drop.
    expect(dropSessionUpdate({ ...base, sessionId: null, storeSessionId: "S1", status: "idle" })).toBe(true);
    // Fresh session never started: drop.
    expect(dropSessionUpdate({ ...base, sessionId: null, storeSessionId: null, status: "streaming" })).toBe(true);
  });

  it("restore window: replayed updates for the RESTORED session pass; foreign ones drop", () => {
    // Replayed updates tagged with the restored session's id pass.
    expect(dropSessionUpdate({ ...base, restoring: true, sessionId: "LOADED", storeSessionId: null, status: "streaming", restoringSessionId: "LOADED" })).toBe(false);
    // Untagged replayed turns pass.
    expect(dropSessionUpdate({ ...base, restoring: true, sessionId: null, storeSessionId: null, status: "streaming", restoringSessionId: "LOADED" })).toBe(false);
    // An abandoned turn still streaming on a FOREIGN session must not ride
    // the restoring exemption into the restored transcript.
    expect(dropSessionUpdate({ ...base, restoring: true, sessionId: "ABANDONED", storeSessionId: null, status: "streaming", restoringSessionId: "LOADED" })).toBe(true);
  });

  it("SubAgent adapter events (sentinel sessionId + agentId) pass only while the own turn streams", () => {
    // CLI 0.5.19 pushes nested subagent activity from a separate adapter with
    // the hard-coded sessionId "default-session" and agentId on the update.
    // Regression guard: the 2026-09-11 cross-session rule dropped ALL of them
    // (subagent cards lost their progress).
    const sub = { sessionId: "default-session", agentId: "agent-1" };
    // Own session streaming → the nested events belong to this turn.
    expect(dropSessionUpdate({ ...base, ...sub, storeSessionId: "S1", status: "streaming" })).toBe(false);
    // Idle own session → stragglers from an abandoned turn drop.
    expect(dropSessionUpdate({ ...base, ...sub, storeSessionId: "S1", status: "idle" })).toBe(true);
    // No session at all → drop.
    expect(dropSessionUpdate({ ...base, ...sub, storeSessionId: null, status: "streaming" })).toBe(true);
    // Reset window → drop (the sentinel never equals the store's id).
    expect(dropSessionUpdate({ ...base, ...sub, resetting: true, storeSessionId: null, status: "streaming" })).toBe(true);
    // Restore window → drop (replay never streams a live subagent).
    expect(dropSessionUpdate({ ...base, ...sub, restoring: true, storeSessionId: null, status: "streaming", restoringSessionId: "LOADED" })).toBe(true);
    // An agentId event addressed to the OWN session (a future CLI stamping
    // the real id) is attributable by sessionId alone — no streaming gate.
    expect(dropSessionUpdate({ ...base, sessionId: "S1", agentId: "agent-1", storeSessionId: "S1", status: "idle" })).toBe(false);
  });
});

describe("block id uniqueness across host reloads (P4)", () => {
  it("seeds and increments beyond Number precision without repeating ids", () => {
    // 36^14 is well beyond Number.MAX_SAFE_INTEGER; increments must stay exact.
    const restored: Block[] = [{ kind: "text", text: "old", id: "b100000000000000" }];
    backfillBlockIds(restored);
    expect(nextBlockId()).toBe("b100000000000001");
    expect(nextBlockId()).toBe("b100000000000002");
  });

  it("backfillBlockIds seeds the counter past restored ids — no duplicate minting", () => {
    // Transcript persisted by a PREVIOUS extension-host lifetime: ids up to
    // b4t (the 404-duplicate-id corruption measured in a real transcript).
    const restored: Block[] = [
      { kind: "user", text: "旧消息", id: "b4s" },
      { kind: "text", text: "旧回复", id: "b4t" },
    ];
    backfillBlockIds(restored);
    // The counter is now seeded past b4t — the next minted id must NOT
    // collide with any restored id (the module counter restarts at 0 on
    // every host reload; without the seed it would mint b1, colliding).
    const fresh = nextBlockId();
    const restoredIds = new Set(restored.map((b) => b.id));
    expect(restoredIds.has(fresh)).toBe(false);
    // And subsequent ids keep growing past the seeded value.
    const next = nextBlockId();
    expect(next).not.toBe(fresh);
    expect(restoredIds.has(next)).toBe(false);
  });

  it("backfillBlockIds assigns ids to legacy blocks and keeps the counter monotonic", () => {
    const legacy: Block[] = [{ kind: "text", text: "无 id 的旧块" }];
    backfillBlockIds(legacy);
    expect(legacy[0]!.id).toBeDefined();
    const after = nextBlockId();
    expect(after).not.toBe(legacy[0]!.id);
  });

  it("restores ALL ids before minting (subagent entries seeded too)", () => {
    const deep: Block[] = [
      { kind: "text", text: "a", id: "bzz" }, // high id on the top level
      { kind: "subagent", agentId: "a1", taskToolCallId: null, title: "", status: "completed", agentType: null, entries: [{ kind: "text", text: "nested", id: "b9z" }] },
    ];
    backfillBlockIds(deep);
    const minted = nextBlockId();
    // bzz parses higher than b9z; the counter must be past the max seen.
    expect(parseInt(minted.slice(1), 36)).toBeGreaterThan(parseInt("bzz".slice(1), 36));
  });

  it("reassignBlockIds re-mints every restored id — a restored session shares NOTHING with the live namespace", () => {
    // Restored transcript with ids from a previous host lifetime (the 404-
    // duplicate-id corruption shape: restored blocks up to b4t).
    const restored: Block[] = [
      { kind: "user", text: "旧消息", id: "b1" },
      { kind: "text", text: "旧回复", id: "b2" },
      { kind: "subagent", agentId: "a1", taskToolCallId: null, title: "", status: "completed", agentType: null, entries: [{ kind: "text", text: "nested", id: "b3" }] },
    ];
    const originalIds = ["b1", "b2", "b3"];
    // Seed the counter past the originals first (backfillBlockIds's job),
    // then re-mint — each block gets a FRESH id from this host's counter.
    backfillBlockIds(restored);
    reassignBlockIds(restored);
    const seen = new Set<string>();
    const walk = (bs: Block[]): void => {
      for (const b of bs) {
        expect(b.id).toBeDefined();
        // No restored id survives the re-mint — the live namespace is clean.
        expect(originalIds).not.toContain(b.id);
        expect(seen.has(b.id!)).toBe(false); // mutually unique
        seen.add(b.id!);
        if (b.kind === "subagent") walk(b.entries);
      }
    };
    walk(restored);
    // And live minting after the restore can never collide either.
    const live = nextBlockId();
    expect(seen.has(live)).toBe(false);
  });
});
