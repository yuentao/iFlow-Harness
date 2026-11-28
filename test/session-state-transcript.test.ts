import { describe, it, expect, vi } from "vitest";
import {
  applySessionUpdate,
  beginUserPrompt,
  isAgentOutputUpdate,
  refreshSessionUsage,
  renameSessionSummary,
  sortSessionSummaries,
  newSessionState,
  deleteUserMessageById,
  findCliHistoryCut,
  setSessions,
  beginReplay,
  endReplay,
  parseTranscriptJsonl,
} from "../shared/session-state";
import { evictBlockPayloads, payloadChars, EVICT_BUDGET_CHARS, EVICT_KEEP_BLOCKS, initialSessionState, collectUserPromptTexts, normalizeUserPromptText, type Block, type SessionState, type ToolBlock } from "../shared/messages";
import type { SessionNotification } from "../src/acp/protocol";
import { SuperAgentManager } from "../src/panel/super-agent";
import type { SuperAgentDeps } from "../src/panel/super-agent";
import { readSuperTranscriptSnapshot } from "../src/panel/super-store";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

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

describe("session replay (M4)", () => {
  it("renders user_message_chunk as a user block while replaying", () => {
    const state = initialSessionState();
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "user_message_chunk", content: { type: "text", text: "历史提问" } }),
      { replaying: true },
    );
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "历史回答" } }),
      { replaying: true },
    );
    expect(state.blocks.map((b) => b.kind)).toEqual(["user", "text"]);
    expect(state.blocks[0]).toMatchObject({ kind: "user", text: "历史提问" });
  });

  it("ignores user_message_chunk in live mode once the transcript has content", () => {
    const state = initialSessionState();
    beginUserPrompt(state, "真实提问");
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "user_message_chunk", content: { type: "text", text: "agent 回显" } }),
    );
    expect(state.blocks.filter((b) => b.kind === "user")).toHaveLength(1);
  });

  it("ignores user_message_chunk live even when the transcript is empty", () => {
    // An echo reaching an empty transcript is stale content from an abandoned
    // turn (新会话 cleared mid-flight) — never the user's real message.
    const state = initialSessionState();
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "user_message_chunk", content: { type: "text", text: "首条" } }),
    );
    expect(state.blocks).toHaveLength(0);
  });

  it("beginReplay clears the transcript and endReplay returns to idle", () => {
    const state = initialSessionState();
    beginUserPrompt(state, "旧内容");
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "旧回答" } }));
    state.pendingQuestions = { id: "q1", questions: [], deadline: Date.now() + 60_000, timeoutMs: 60_000 };
    beginReplay(state);
    // No placeholder block: the replay wait is rendered by the webview's own
    // indicator while `replaying` is true.
    expect(state.blocks).toHaveLength(0);
    expect(state.replaying).toBe(true);
    expect(state.status).toBe("streaming");
    expect(state.pendingApproval).toBeNull();
    // Review B3: the shared transcript-field list must include
    // pendingQuestions — a question card from the outgoing session used to
    // survive into the restored transcript.
    expect(state.pendingQuestions).toBeNull();
    applySessionUpdate(
      state,
      notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "新内容" } }),
      { replaying: true },
    );
    endReplay(state);
    expect(state.replaying).toBe(false);
    expect(state.status).toBe("idle");
    expect(state.blocks).toHaveLength(1);
  });
});

describe("session switcher (M4)", () => {
  it("setSessions replaces the list", () => {
    const state = initialSessionState();
    setSessions(state, [{ id: "s1", label: "会话一", updatedAt: 1 }]);
    expect(state.sessions).toHaveLength(1);
    expect(state.sessions[0]!.label).toBe("会话一");
  });

  it("newSessionState preserves workspace-scoped session list and flags", () => {
    const state = initialSessionState();
    setSessions(state, [{ id: "s1", label: "会话一", updatedAt: 1 }]);
    state.activeSessionId = "s1";
    state.replaying = true;
    const fresh = newSessionState(state);
    expect(fresh.sessions).toHaveLength(1);
    expect(fresh.activeSessionId).toBe("s1");
    expect(fresh.replaying).toBe(true);
    // Session-scoped state still resets.
    expect(fresh.blocks).toHaveLength(0);
    expect(fresh.sessionId).toBeNull();
  });

  it("sortSessionSummaries: pinned first, then newest activity (M4 P1-8)", () => {
    const input = [
      { id: "old", label: "旧", updatedAt: 100 },
      { id: "pin-old", label: "置顶旧", updatedAt: 50, pinned: true },
      { id: "new", label: "新", updatedAt: 300 },
      { id: "arch-new", label: "归档新", updatedAt: 200, archived: true },
      { id: "pin-new", label: "置顶新", updatedAt: 400, pinned: true },
    ];
    const sorted = sortSessionSummaries(input);
    expect(sorted.map((s) => s.id)).toEqual(["pin-new", "pin-old", "new", "arch-new", "old"]);
    // Immutable: the stored index and the caller's array never alias mutations.
    expect(input.map((s) => s.id)).toEqual(["old", "pin-old", "new", "arch-new", "pin-new"]);
  });

  it("renameSessionSummary: updates the label, keeps flags and stamps", () => {
    const input = [
      { id: "a", label: "旧标题", updatedAt: 100, pinned: true, archived: true },
      { id: "b", label: "另一个", updatedAt: 200 },
    ];
    const renamed = renameSessionSummary(input, "a", "  新标题  ");
    expect(renamed).not.toBe(input);
    expect(renamed[0]).toEqual({ id: "a", label: "新标题", updatedAt: 100, pinned: true, archived: true });
    expect(renamed[1]).toBe(input[1]);
    // Unknown id / unchanged label / empty label are no-ops (same reference),
    // so the host can skip a persist.
    expect(renameSessionSummary(input, "missing", "x")).toBe(input);
    expect(renameSessionSummary(input, "a", "旧标题")).toBe(input);
    expect(renameSessionSummary(input, "a", "   ")).toBe(input);
  });
});

describe("deleteUserMessageById (truncate transcript at a user turn)", () => {
  function seeded(): SessionState {
    const state = initialSessionState();
    beginUserPrompt(state, "第一条");
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "回复一" } }));
    beginUserPrompt(state, "第二条");
    applySessionUpdate(state, notify({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "回复二" } }));
    return state;
  }

  it("removes the user block AND everything after it, returning the index", () => {
    const state = seeded();
    const firstUser = state.blocks.find((b) => b.kind === "user" && b.text === "第一条")!;
    const before = state.blocks.length;
    const index = deleteUserMessageById(state, firstUser.id!);
    expect(index).toBe(0);
    // Everything from the deleted turn on is gone — no orphaned reply.
    expect(state.blocks).toHaveLength(0);
    expect(state.blocks.length).toBeLessThan(before);
  });

  it("keeps earlier turns when deleting a later message", () => {
    const state = seeded();
    const secondUser = state.blocks.find((b) => b.kind === "user" && b.text === "第二条")!;
    const index = deleteUserMessageById(state, secondUser.id!);
    expect(index).toBeGreaterThan(0);
    // The first turn (user + reply) survives untouched.
    expect(state.blocks.map((b) => b.kind)).toEqual(["user", "text"]);
    expect((state.blocks[0] as { text: string }).text).toBe("第一条");
  });

  it("recomputes the usage estimate after the deletion", () => {
    const state = seeded();
    refreshSessionUsage(state);
    const before = state.usage!.inputTokens;
    expect(before).toBeGreaterThan(0);
    const firstUser = state.blocks.find((b) => b.kind === "user")!;
    deleteUserMessageById(state, firstUser.id!);
    // Deleting every turn drops the input estimate to the emptied baseline.
    expect(state.usage!.inputTokens).toBeLessThan(before);
  });

  it("returns null for a non-user block id or an unknown id", () => {
    const state = seeded();
    const textBlock = state.blocks.find((b) => b.kind === "text")!;
    expect(deleteUserMessageById(state, textBlock.id!)).toBeNull();
    expect(deleteUserMessageById(state, "no-such-id")).toBeNull();
    // Untouched on a miss.
    expect(state.blocks.length).toBeGreaterThan(0);
  });
});

describe("findCliHistoryCut (locate a turn inside the CLI chatHistory)", () => {
  const user = (text: string) => ({ role: "user", parts: [{ text }] });
  const model = (text: string) => ({ role: "model", parts: [{ text }] });
  const toolResp = (name: string) => ({ role: "user", parts: [{ functionResponse: { name, response: {} } }] });
  const injected = (text: string) => user(text);
  const truncate = (index: number) => ({ kind: "truncate" as const, index });

  it("truncates at the target's exact text-only entry", () => {
    const history = [user("第一条"), model("回复"), user("第二条"), model("回复二")];
    expect(findCliHistoryCut(history, ["第一条", "第二条"], 1)).toEqual(truncate(2));
    expect(findCliHistoryCut(history, ["第一条", "第二条"], 0)).toEqual(truncate(0));
  });

  it("matches by prefix (agent-side text carries an attachment block the transcript lacks)", () => {
    const history = [user("看这个文件\n\n用户附带以下本地文件（可按需读取）：\n- a.ts → /p/a.ts")];
    expect(findCliHistoryCut(history, ["看这个文件"], 0)).toEqual(truncate(0));
  });

  it("多仓库协作：可选重写钩子让 @别名/rel 与 CLI 的绝对路径形态对齐", () => {
    const cliText = "看 @/repo-b/src/a.ts";
    const history = [user(cliText), model("回复")];
    const transcript = ["看 @repo-b/src/a.ts"];
    // 不重写 → 匹配不上（保守跳过，不截断）
    expect(findCliHistoryCut(history, transcript, 0)).toEqual({ kind: "skip" });
    // 用与发送同源的重写 → 命中
    const rewrite = (text: string) => text.replace(/@repo-b\/([^\s]+)/g, "@/repo-b/$1");
    expect(findCliHistoryCut(history, transcript, 0, rewrite)).toEqual(truncate(0));
  });

  it("disambiguates identical prompts by occurrence", () => {
    const history = [user("hi"), model("a"), user("hi"), model("b")];
    expect(findCliHistoryCut(history, ["hi", "hi"], 0)).toEqual(truncate(0));
    expect(findCliHistoryCut(history, ["hi", "hi"], 1)).toEqual(truncate(2));
  });

  it("ignores CLI-injected turns (Please continue. / compression summary)", () => {
    // The next-speaker loop and auto-compression inject role:"user" entries
    // with foreign text; occurrence matching must walk past them.
    const history = [
      user("原始提问"),
      model("答"),
      injected("Please continue."),
      model("续答"),
      user("第二个提问"),
    ];
    expect(findCliHistoryCut(history, ["原始提问", "第二个提问"], 1)).toEqual(truncate(4));
  });

  it("keeps exact and attachment-prefix occurrences in one chronological pool", () => {
    const history = [
      user("hi\n\n用户附带以下本地文件（可按需读取）：\n- a.ts → /p/a.ts"),
      model("x"),
      user("hi"),
    ];
    expect(findCliHistoryCut(history, ["hi", "hi"], 0)).toEqual(truncate(0));
    expect(findCliHistoryCut(history, ["hi", "hi"], 1)).toEqual(truncate(2));
  });

  it("never matches a prompt that is only a prefix of the CLI turn (attachment block shape required)", () => {
    const history = [user("部署服务并检查日志")];
    // "部署服务" is a bare prefix without the attachment block — not a match.
    expect(findCliHistoryCut(history, ["部署服务"], 0)).toEqual({ kind: "skip" });
  });

  it("strips whole system-reminder parts before matching", () => {
    const history = [
      { role: "user", parts: [{ text: "<system-reminder>context</system-reminder>" }, { text: "真正的提问" }] },
    ];
    expect(findCliHistoryCut(history, ["真正的提问"], 0)).toEqual(truncate(0));
  });

  it("never matches a tool-response entry (role user but functionResponse parts)", () => {
    const history = [toolResp("read_file"), model("x")];
    expect(findCliHistoryCut(history, ["read_file"], 0)).toEqual({ kind: "skip" });
  });

  it("keeps the typed text of an image turn (inlineData part ignored)", () => {
    const history = [
      { role: "user", parts: [{ text: "看这个截图" }, { inlineData: { data: "AAA", mimeType: "image/png" } }] },
      model("看到了"),
    ];
    expect(findCliHistoryCut(history, ["看这个截图"], 0)).toEqual(truncate(0));
  });

  it("cuts at the first surviving successor when the target was compressed away", () => {
    // CLI compressed its head into a summary entry: the target prompt is gone
    // but its successor remains — cutting at the successor drops the whole tail.
    const history = [
      injected("This session is being continued from a previous conversation that ran out of context. ..."),
      model("..."),
      user("幸存的后续提问"),
    ];
    expect(findCliHistoryCut(history, ["被压缩的原始提问", "幸存的后续提问"], 0)).toEqual(truncate(2));
  });

  it("skips (transcript-only delete) when nothing of the tail remains in the CLI", () => {
    const history = [model("这是压缩后的摘要，原文已不在上下文中。")];
    expect(findCliHistoryCut(history, ["很久以前被压缩掉的原始提问"], 0)).toEqual({ kind: "skip" });
  });

  it("skips for a slash command the CLI never recorded", () => {
    const history = [user("真正的提问"), model("答")];
    // /compress rides the transcript but never reaches chatHistory.
    expect(findCliHistoryCut(history, ["真正的提问", "/compress"], 1)).toEqual({ kind: "skip" });
  });

  it("refuses to guess when an earlier surviving turn sits after the anchor", () => {
    // Compression remap: transcript [X, Y] but the CLI only kept one "X" that
    // occurrence-maps behind Y's own surviving copy — cutting there would eat
    // Y's successor context... the safety net must refuse the cut instead.
    // Deleting "甲" with a transcript whose later copy of "甲" maps AFTER "乙"
    // (history below) would cut into kept context → skip.
    const remap = [user("乙"), model("b"), user("甲")];
    expect(findCliHistoryCut(remap, ["甲", "乙", "甲"], 0)).toEqual({ kind: "skip" });
    // Sanity: the same history with an aligned transcript truncates fine.
    expect(findCliHistoryCut(remap, ["乙", "甲"], 1)).toEqual(truncate(2));
  });

  it("returns skip for a non-array history and refuses on empty prompt text", () => {
    expect(findCliHistoryCut(undefined, ["x"], 0)).toEqual({ kind: "skip" });
    expect(findCliHistoryCut({ not: "an array" }, ["x"], 0)).toEqual({ kind: "skip" });
    expect(findCliHistoryCut([user("x")], ["   "], 0)).toEqual({ kind: "refuse", reason: "empty" });
  });

  it("matches the zero-width-escaped form the CLI persisted", () => {
    // toAgentPromptText prefixes U+200B to non-command "/" input; the CLI
    // stores the escaped text, the transcript block carries the same escape.
    const history = [user("\u200B/foo not a command")];
    expect(findCliHistoryCut(history, ["\u200B/foo not a command"], 0)).toEqual(truncate(0));
  });
});

describe("normalizeUserPromptText & collectUserPromptTexts", () => {
  it("strips the zero-width escape and the attachment note lines", () => {
    expect(normalizeUserPromptText("\u200B/foo bar")).toBe("/foo bar");
    expect(normalizeUserPromptText("看这个\n（文件：a.ts → /p/a.ts）\n（文件：b.ts → /p/b.ts）")).toBe("看这个");
  });

  it("collects user prompts oldest→newest, deduped keeping the last, notes stripped", () => {
    const state = initialSessionState();
    beginUserPrompt(state, "第一条");
    beginUserPrompt(state, "重复");
    beginUserPrompt(state, "第二条");
    beginUserPrompt(state, "重复");
    const texts = collectUserPromptTexts(state.blocks);
    // Dedup keeps the LAST occurrence → "重复" sits at its newest position.
    expect(texts).toEqual(["第一条", "第二条", "重复"]);
  });

  it("drops attachment-only prompts down to their typed text and skips blanks", () => {
    const state = initialSessionState();
    beginUserPrompt(state, "看文件", undefined, [{ name: "a.ts", path: "/p/a.ts" }]);
    const texts = collectUserPromptTexts(state.blocks);
    expect(texts).toEqual(["看文件"]);
  });
});

describe("isAgentOutputUpdate (empty-response detection)", () => {
  it("counts visible agent output: text, thought, tool call, tool update, plan", () => {
    expect(isAgentOutputUpdate({ sessionUpdate: "agent_message_chunk" })).toBe(true);
    expect(isAgentOutputUpdate({ sessionUpdate: "agent_thought_chunk" })).toBe(true);
    expect(isAgentOutputUpdate({ sessionUpdate: "tool_call" })).toBe(true);
    expect(isAgentOutputUpdate({ sessionUpdate: "tool_call_update" })).toBe(true);
    expect(isAgentOutputUpdate({ sessionUpdate: "plan" })).toBe(true);
  });

  it("metadata-only and user-echo updates are NOT output", () => {
    // available_commands_update / current_mode_update fire on session/new and
    // mode switches — an empty-response turn can still emit them, so counting
    // them would mask the failure the gate exists to catch.
    expect(isAgentOutputUpdate({ sessionUpdate: "available_commands_update" })).toBe(false);
    expect(isAgentOutputUpdate({ sessionUpdate: "current_mode_update" })).toBe(false);
    // The user's own turn echoed by the agent (live prompts render from the
    // host's beginUserPrompt block; replay uses this channel).
    expect(isAgentOutputUpdate({ sessionUpdate: "user_message_chunk" })).toBe(false);
  });
});

describe("super-transcript payload eviction mirrors the main channel", () => {
  type Sent = { sessionId: string; from: number; blocks: Block[] };
  type MgrInternals = {
    transcriptFor: (id: string) => { state: SessionState; dirtyFrom: number | null };
    markTranscriptDirty: (id: string, index: number) => void;
    flushTranscripts: () => void;
  };

  const toolBlock = (id: string, chars: number): ToolBlock => ({
    kind: "tool",
    id,
    toolCallId: id,
    toolName: "run_shell_command",
    title: "Shell",
    toolKind: "execute",
    status: "completed",
    output: "x".repeat(chars),
    locations: [],
    diff: { path: "p.ts", oldText: "a", newText: "b" },
  });
  // Heavy blocks with no diff so payloadChars === output.length (4M budget math stays exact).
  const heavy = (id: string, chars: number): ToolBlock => ({ ...toolBlock(id, chars), diff: null });

  function makeManager(sent: Sent[]): SuperAgentManager {
    // Only onTranscript is touched on this path; the rest of the deps are inert here.
    return new SuperAgentManager({
      onTranscript: (sessionId: string, from: number, blocks: Block[]) => {
        sent.push({ sessionId, from, blocks });
      },
    } as unknown as SuperAgentDeps);
  }

  it("sends full payload first, then evicts only host-side old blocks and marks them", () => {
    const sent: Sent[] = [];
    const manager = makeManager(sent);
    const internals = manager as unknown as MgrInternals;
    const entry = internals.transcriptFor("child-1");
    // 205 light blocks: the 200-block cap releases the oldest 5 (budget never binds).
    entry.state.blocks = Array.from({ length: 205 }, (_, i) => toolBlock(`t${i}`, 10));
    internals.markTranscriptDirty("child-1", 0);
    internals.flushTranscripts();

    // onTranscript ran BEFORE eviction: webview received the untrimmed payload.
    expect(sent).toHaveLength(1);
    expect(sent[0]!.sessionId).toBe("child-1");
    expect(sent[0]!.from).toBe(0);
    expect(sent[0]!.blocks).toHaveLength(205);
    expect((sent[0]!.blocks[0] as ToolBlock).output).toBe("x".repeat(10));
    expect((sent[0]!.blocks[0] as ToolBlock).evicted).toBeUndefined();

    // Host memory trimmed: oldest 5 evicted, newest 200 stay intact.
    const host = manager.transcriptBlocks("child-1");
    expect(host).toHaveLength(205); // eviction never drops blocks (incremental index stays valid)
    expect((host[0] as ToolBlock).evicted).toBe(true);
    expect((host[0] as ToolBlock).output).toBe("");
    expect((host[0] as ToolBlock).hadDiff).toBe(true); // revert chip still renders
    expect((host[4] as ToolBlock).evicted).toBe(true);
    expect((host[5] as ToolBlock).evicted).toBeUndefined();
    expect((host[204] as ToolBlock).output).toBe("x".repeat(10));
    // The pushed slice kept the original block objects; eviction created new ones.
    expect(host[204]).toBe(sent[0]!.blocks[204]);
  });

  it("cuts the host keep window by char budget while keeping the newest turns renderable", () => {
    const sent: Sent[] = [];
    const manager = makeManager(sent);
    const internals = manager as unknown as MgrInternals;
    const entry = internals.transcriptFor("child-2");
    // 60 monster payloads ≈ 6M chars: the 4M char budget binds before the 200-block cap.
    entry.state.blocks = Array.from({ length: 60 }, (_, i) => heavy(`m${i}`, 100_000));
    internals.markTranscriptDirty("child-2", 0);
    internals.flushTranscripts();

    const host = manager.transcriptBlocks("child-2");
    expect(host.filter((b) => (b as ToolBlock).evicted)).toHaveLength(20);
    expect((host[19] as ToolBlock).evicted).toBe(true);
    expect((host[20] as ToolBlock).evicted).toBeUndefined();
    expect((host[20] as ToolBlock).output).toBe("x".repeat(100_000));
    const keptPayload = host.slice(20).reduce((sum, b) => sum + payloadChars(b), 0);
    expect(keptPayload).toBeLessThanOrEqual(EVICT_BUDGET_CHARS);
  });

  it("is idempotent: a repeat flush re-sends nothing and re-evicts nothing", () => {
    const sent: Sent[] = [];
    const manager = makeManager(sent);
    const internals = manager as unknown as MgrInternals;
    const entry = internals.transcriptFor("child-3");
    entry.state.blocks = Array.from({ length: 205 }, (_, i) => toolBlock(`t${i}`, 10));
    internals.markTranscriptDirty("child-3", 0);
    internals.flushTranscripts();
    const first = manager.transcriptBlocks("child-3");
    expect(sent).toHaveLength(1);

    // No new dirty index → a second flush is a no-op.
    internals.flushTranscripts();
    expect(sent).toHaveLength(1);
    expect(manager.transcriptBlocks("child-3")).toEqual(first);
    // Re-running the same pure eviction on the trimmed snapshot is identity-stable.
    expect(evictBlockPayloads(first, EVICT_KEEP_BLOCKS)).toBe(first);
  });

  it("终态落盘写的是已裁剪窗口，不是未裁剪的完整载荷", async () => {
    const sent: Sent[] = [];
    const storageDir = fs.mkdtempSync(path.join(os.tmpdir(), "iflow-supersnap-"));
    try {
      const manager = new SuperAgentManager({
        onTranscript: (sessionId: string, from: number, blocks: Block[]) => {
          sent.push({ sessionId, from, blocks });
        },
        superStoreDir: () => storageDir,
        log: { info: () => {}, warn: () => {}, error: () => {} },
      } as unknown as SuperAgentDeps);
      const internals = manager as unknown as MgrInternals & {
        persistTranscriptSnapshot: (id: string) => Promise<void>;
      };
      const entry = internals.transcriptFor("child-4");
      entry.state.blocks = Array.from({ length: 205 }, (_, i) => toolBlock(`t${i}`, 10));
      internals.markTranscriptDirty("child-4", 0);
      internals.flushTranscripts(); // onTranscript first (full), then host eviction

      await internals.persistTranscriptSnapshot("child-4");

      const onDisk = await readSuperTranscriptSnapshot(storageDir, "child-4");
      expect(onDisk).toHaveLength(205); // eviction drops no blocks (index stays valid)
      expect((onDisk[0] as ToolBlock).evicted).toBe(true);
      expect((onDisk[0] as ToolBlock).output).toBe("");
      expect((onDisk[204] as ToolBlock).output).toBe("x".repeat(10));
      // 磁盘快照 = 宿主已裁剪的窗口，而不是 webview 收到的完整载荷。
      expect(onDisk).toEqual(manager.transcriptBlocks("child-4"));
      expect((sent[0]!.blocks[0] as ToolBlock).output).toBe("x".repeat(10));
    } finally {
      fs.rmSync(storageDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    }
  });
});

describe("多模态图片说明（方案 C）", () => {
  it("beginUserPrompt 把逐图说明写进用户块；旧调用不产生该字段", () => {
    const state = initialSessionState();
    beginUserPrompt(state, "两张图", ["data:a", "data:b"], undefined, undefined, ["报错弹窗", ""]);
    expect(state.blocks.at(-1)).toMatchObject({
      kind: "user",
      images: ["data:a", "data:b"],
      imageCaptions: ["报错弹窗", ""],
    });

    // 旧调用（第 6 个参数缺省）：向后兼容，块上根本没有该字段。
    const legacy = initialSessionState();
    beginUserPrompt(legacy, "一张图", ["data:a"]);
    expect((legacy.blocks.at(-1) as { imageCaptions?: string[] }).imageCaptions).toBeUndefined();

    // 全是空白说明 == 没有说明（不写入空字段）。
    const blank = initialSessionState();
    beginUserPrompt(blank, "一张图", ["data:a"], undefined, undefined, ["   "]);
    expect((blank.blocks.at(-1) as { imageCaptions?: string[] }).imageCaptions).toBeUndefined();

    // 没有图片时即便传了说明也不写（说明与图片同下标，无图即无意义）。
    const noImages = initialSessionState();
    beginUserPrompt(noImages, "纯文本", undefined, undefined, undefined, ["多余说明"]);
    expect((noImages.blocks.at(-1) as { imageCaptions?: string[] }).imageCaptions).toBeUndefined();
  });

  it("没有 imageCaptions 的旧转录仍可解析", () => {
    const jsonl = [
      JSON.stringify({ type: "user", message: { content: "老消息" } }),
      JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "旧回答" }] } }),
    ].join("\n");
    const { blocks } = parseTranscriptJsonl(jsonl);
    expect(blocks.map((b) => b.kind)).toEqual(["user", "text"]);
    expect((blocks[0] as { imageCaptions?: string[] }).imageCaptions).toBeUndefined();
  });
});
