/**
 * Tests for the pure snapshot/tail payload assembly extracted from
 * `SessionStore.pushSnapshot()`. Assertions pin the exact wire shape so the
 * host/store refactor stays byte-for-byte equivalent.
 */
import { describe, expect, it } from "vitest";
import { buildSnapshotMessage, type SnapshotBuilderInput } from "../src/panel/snapshot-builder.js";
import {
  initialSessionState,
  type Block,
  type PendingApprovalUi,
  type QueuedPromptUi,
  type SessionState,
} from "../shared/messages.js";
import type { SuperSessionUi } from "../shared/super-agent.js";

/** Stamp the version into state the way SessionStore.pushSnapshot() does. */
function stamped(state: SessionState, blockVersion: number): SessionState {
  return { ...state, blockVersion };
}

function textBlock(text: string): Block {
  return { kind: "text", text };
}

function toolBlock(status: "in_progress" | "completed" = "in_progress"): Block {
  return {
    kind: "tool",
    toolCallId: "t1",
    toolName: "read_file",
    title: "读取文件",
    toolKind: "read",
    status,
    output: "",
    locations: [],
    diff: null,
  };
}

describe("buildSnapshotMessage (pure snapshot/tail assembly)", () => {
  it("empty session → full snapshot: stamped version, empty blocks, locale and anchors", () => {
    const state = stamped(initialSessionState(), 1);
    const input: SnapshotBuilderInput = {
      state,
      blockVersion: 1,
      syncedBlocks: null,
      syncedLen: 0,
      syncedVersion: 0,
      mutatedFrom: null,
      language: "zh-cn",
    };
    const built = buildSnapshotMessage(input);
    expect(built.message.type).toBe("snapshot");
    if (built.message.type !== "snapshot") throw new Error("unreachable");
    expect(built.message.state).toEqual(state);
    expect(built.message.state).not.toBe(state); // shallow shell copy
    expect(built.message.state.blocks).toBe(state.blocks); // P-1: blocks by reference
    expect(built.message.state.blockVersion).toBe(1);
    expect(built.message.state.status).toBe("connecting");
    expect(built.message.locale).toBe("zh-cn");
    expect(built.syncedBlocks).toBe(state.blocks);
    expect(built.syncedLen).toBe(0);
    expect(built.syncedVersion).toBe(1);
  });

  it("streaming tool call on an intact anchor → patch from the mutated block", () => {
    const blocks: Block[] = [textBlock("问题"), toolBlock("in_progress")];
    const state = stamped({ ...initialSessionState(), blocks, status: "streaming" }, 4);
    const built = buildSnapshotMessage({
      state,
      blockVersion: 4,
      syncedBlocks: blocks,
      syncedLen: 1,
      syncedVersion: 3,
      mutatedFrom: 1,
      language: "en",
    });
    expect(built.message.type).toBe("blockPatch");
    if (built.message.type !== "blockPatch") throw new Error("unreachable");
    expect(built.message.baseVersion).toBe(3);
    expect(built.message.tailStart).toBe(1);
    expect(built.message.blocks).toHaveLength(1);
    expect(built.message.blocks[0]).toBe(blocks[1]); // tail slice keeps block identity
    expect(built.message.tail.status).toBe("streaming");
    expect(built.message.tail.blockVersion).toBe(4);
    expect("blocks" in built.message.tail).toBe(false); // metadata only
    expect(built.syncedBlocks).toBe(blocks);
    expect(built.syncedLen).toBe(2);
    expect(built.syncedVersion).toBe(4);
  });

  it("metadata-only flush → empty block range from the anchored tail block", () => {
    const blocks: Block[] = [textBlock("已回答")];
    const state = stamped({ ...initialSessionState(), blocks, sessionId: "s9" }, 2);
    const built = buildSnapshotMessage({
      state,
      blockVersion: 2,
      syncedBlocks: blocks,
      syncedLen: 1,
      syncedVersion: 1,
      mutatedFrom: null,
    });
    expect(built.message.type).toBe("blockPatch");
    if (built.message.type !== "blockPatch") throw new Error("unreachable");
    expect(built.message.blocks).toEqual([]);
    expect(built.message.tailStart).toBe(0); // Math.max(0, syncedLen - 1)
    expect(built.message.tail.sessionId).toBe("s9");
    expect(built.message.tail.blockVersion).toBe(2);
    expect(built.syncedLen).toBe(1);
    expect(built.syncedVersion).toBe(2);
  });

  it("superSessions / queue / pendingApproval ride the full snapshot unchanged", () => {
    const superSessions: SuperSessionUi[] = [
      {
        id: "super-1",
        title: "修复登录",
        task: "修好 src/auth.ts",
        status: "running",
        isolation: { kind: "git_worktree", path: "/tmp/wt", branch: "iflow/super/a" },
        createdAt: 1,
        updatedAt: 2,
        reports: [],
      },
    ];
    const queue: QueuedPromptUi[] = [{ id: "q1", text: "排队的问题", attachments: [], enqueuedAt: 7 }];
    const pendingApproval: PendingApprovalUi = {
      id: "a1",
      toolName: "write_file",
      title: "写入配置",
      toolKind: "edit",
      locations: [],
      options: [{ optionId: "allow_once", name: "允许一次", kind: "allow_once" }],
      deadline: 99,
      timeoutMs: 300000,
    };
    const state = stamped(
      {
        ...initialSessionState(),
        status: "idle",
        superSessions,
        queue,
        pendingApproval,
        superWaiting: true,
        queuePaused: true,
      },
      1,
    );
    const built = buildSnapshotMessage({
      state,
      blockVersion: 1,
      syncedBlocks: null,
      syncedLen: 0,
      syncedVersion: 0,
      mutatedFrom: null,
      language: "zh-cn",
    });
    expect(built.message.type).toBe("snapshot");
    if (built.message.type !== "snapshot") throw new Error("unreachable");
    // Same references: the builder shallow-copies the shell, never rewrites payloads.
    expect(built.message.state.superSessions).toBe(superSessions);
    expect(built.message.state.queue).toBe(queue);
    expect(built.message.state.pendingApproval).toBe(pendingApproval);
    expect(built.message.state.superWaiting).toBe(true);
    expect(built.message.state.queuePaused).toBe(true);
    expect(built.message.state.blockVersion).toBe(1);
  });

  it("anchor swap degrades to a full snapshot even when length does not shrink", () => {
    const oldBlocks: Block[] = [textBlock("旧")];
    const newBlocks: Block[] = [textBlock("新")];
    const state = stamped({ ...initialSessionState(), blocks: newBlocks }, 2);
    const built = buildSnapshotMessage({
      state,
      blockVersion: 2,
      syncedBlocks: oldBlocks, // replaceState swapped the array identity
      syncedLen: 1,
      syncedVersion: 1,
      mutatedFrom: null,
    });
    expect(built.message.type).toBe("snapshot");
    if (built.message.type !== "snapshot") throw new Error("unreachable");
    expect(built.message.state.blocks).toBe(newBlocks);
    expect(built.syncedBlocks).toBe(newBlocks);
    expect(built.syncedLen).toBe(1);
    expect(built.syncedVersion).toBe(2);
  });

  it("webview version mismatch degrades to a full snapshot", () => {
    const blocks: Block[] = [textBlock("一")];
    const state = stamped({ ...initialSessionState(), blocks }, 5);
    const built = buildSnapshotMessage({
      state,
      blockVersion: 5,
      syncedBlocks: blocks, // identity intact
      syncedLen: 1,
      syncedVersion: 3, // but webview is behind 4 → cannot patch
      mutatedFrom: 0,
    });
    expect(built.message.type).toBe("snapshot");
  });

  it("does not mutate the caller's state", () => {
    const blocks: Block[] = [textBlock("一")];
    const state = stamped({ ...initialSessionState(), blocks }, 2);
    const before = { ...state };
    buildSnapshotMessage({
      state,
      blockVersion: 2,
      syncedBlocks: blocks,
      syncedLen: 1,
      syncedVersion: 1,
      mutatedFrom: 0,
    });
    expect(state).toEqual(before);
    expect(state.blocks).toBe(blocks);
  });
});
