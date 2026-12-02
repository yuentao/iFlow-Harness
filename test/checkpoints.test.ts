/**
 * Turn-level conversation checkpoints.
 *
 * Two layers, tested bottom-up:
 * 1. `shared/checkpoints.ts` — pure reducers (upsert / prune / re-anchor /
 *    label / index round-trip / retention). No git, no vscode.
 * 2. `SessionStore` — the checkpoint projection is non-blocks metadata: it
 *    must ride the blockPatch tail channel without disturbing anchoring.
 *
 * File snapshots and the shadow git manager were removed; rollback is
 * conversation-only, so only the turn-anchor projection remains.
 */

import { describe, it, expect } from "vitest";
import {
  checkpointLabelFromText,
  parseCheckpointIndex,
  planCheckpointRetention,
  pruneCheckpointsForBlocks,
  reanchorCheckpoints,
  serializeCheckpointIndex,
  upsertCheckpoint,
} from "../shared/checkpoints.js";
import type { CheckpointUi } from "../shared/messages.js";
import { SessionStore } from "../src/panel/store.js";
import { initialSessionState, type HostToWebview } from "../shared/messages.js";

function cp(userBlockId: string, turnIndex: number, over: Partial<CheckpointUi> = {}): CheckpointUi {
  return {
    userBlockId,
    turnIndex,
    sha: null,
    createdAt: 1_000 + turnIndex,
    partial: true,
    label: `turn ${turnIndex}`,
    ...over,
  };
}

describe("shared checkpoint reducers", () => {
  it("labels from the first line, capped at 30 chars with an ellipsis", () => {
    expect(checkpointLabelFromText("第一行\n第二行")).toBe("第一行");
    const long = "字".repeat(40);
    const label = checkpointLabelFromText(long);
    expect(label).toHaveLength(31); // 30 chars + the ellipsis
    expect(label.endsWith("…")).toBe(true);
  });

  it("strips attachment note lines before labelling", () => {
    expect(checkpointLabelFromText("改一下登录页\n（文件：a.ts → /tmp/a.ts）")).toBe("改一下登录页");
  });

  it("upsert is idempotent per anchor and immutable", () => {
    const base = [cp("u1", 0)];
    const again = upsertCheckpoint(base, cp("u1", 0, { label: "renamed" }));
    expect(again).toHaveLength(1);
    expect(again[0]!.label).toBe("renamed");
    expect(base[0]!.label).toBe("turn 0"); // original untouched
    const added = upsertCheckpoint(base, cp("u2", 1));
    expect(added.map((c) => c.userBlockId)).toEqual(["u1", "u2"]);
  });

  it("prune drops checkpoints whose user block is gone", () => {
    const list = [cp("u1", 0), cp("u2", 1), cp("u3", 2)];
    const blocks = [{ kind: "user", id: "u1" }, { kind: "text" }, { kind: "user", id: "u3" }];
    expect(pruneCheckpointsForBlocks(list, blocks).map((c) => c.userBlockId)).toEqual(["u1", "u3"]);
  });

  it("prune returns a copy (never the same reference) even when nothing drops", () => {
    const list = [cp("u1", 0)];
    const blocks = [{ kind: "user", id: "u1" }];
    const out = pruneCheckpointsForBlocks(list, blocks);
    expect(out).not.toBe(list);
    expect(out).toEqual(list);
  });

  it("re-anchor maps old ids to new, dropping dead anchors", () => {
    const list = [cp("old-1", 0), cp("old-2", 1)];
    const remap = new Map([["old-1", "new-1"]]); // old-2's block did not survive
    const out = reanchorCheckpoints(list, remap);
    expect(out).toHaveLength(1);
    expect(out[0]!.userBlockId).toBe("new-1");
    expect(out[0]!.turnIndex).toBe(0); // metadata preserved
  });

  it("index round-trips through serialize/parse; corrupt input → null", () => {
    const list = [cp("u1", 0), cp("u2", 1)];
    const parsed = parseCheckpointIndex(serializeCheckpointIndex(list));
    expect(parsed).toEqual(list);
    expect(parseCheckpointIndex("{ not json")).toBeNull();
    expect(parseCheckpointIndex('{"checkpoints":"nope"}')).toBeNull();
  });

  it("parse accepts legacy entries carrying a sha (no file restore is attempted)", () => {
    const raw = JSON.stringify({
      version: 1,
      checkpoints: [cp("u1", 0, { sha: "legacy-sha", partial: false })],
    });
    expect(parseCheckpointIndex(raw)?.[0]?.userBlockId).toBe("u1");
  });

  it("parse drops malformed entries but keeps valid ones", () => {
    const raw = JSON.stringify({
      version: 1,
      checkpoints: [cp("u1", 0), { userBlockId: "bad" }],
    });
    expect(parseCheckpointIndex(raw)?.map((c) => c.userBlockId)).toEqual(["u1"]);
  });

  it("retention keeps the newest N, drops oldest first", () => {
    const list = [cp("u1", 0), cp("u2", 1), cp("u3", 2)];
    const { kept, dropped } = planCheckpointRetention(list, 2);
    expect(kept.map((c) => c.userBlockId)).toEqual(["u2", "u3"]);
    expect(dropped.map((c) => c.userBlockId)).toEqual(["u1"]);
  });

  it("retention is a no-op at/below the cap or when disabled", () => {
    const list = [cp("u1", 0), cp("u2", 1)];
    expect(planCheckpointRetention(list, 2).dropped).toEqual([]);
    expect(planCheckpointRetention(list, 5).kept).toEqual(list);
    expect(planCheckpointRetention(list, 0).dropped).toEqual([]);
    expect(planCheckpointRetention(list, Number.NaN).dropped).toEqual([]);
  });

  it("retention counts every conversation anchor toward the budget", () => {
    const list = [cp("u1", 0), cp("u2", 1)];
    const { kept } = planCheckpointRetention(list, 1);
    expect(kept.map((c) => c.userBlockId)).toEqual(["u2"]);
  });
});

// ---------------------------------------------------------------------------
// SessionStore — checkpoint projection rides the tail channel.
// ---------------------------------------------------------------------------

describe("SessionStore checkpoint projection (tail channel)", () => {
  function makeStore(): { store: SessionStore; messages: HostToWebview[] } {
    const messages: HostToWebview[] = [];
    const store = new SessionStore({ post: (m) => messages.push(m), flushIntervalMs: 5 });
    return { store, messages };
  }

  it("setCheckpoints pushes the projection on snapshot and blockPatch tails", async () => {
    const { store, messages } = makeStore();
    store.markConnected(); // full anchor
    store.userPrompt("第一问");
    store.setCheckpoints([cp("u1", 0)]);
    store.pushSnapshot();
    const last = messages[messages.length - 1]!;
    if (last.type !== "blockPatch") throw new Error(`expected blockPatch, got ${last.type}`);
    expect(last.tail.checkpoints).toEqual([cp("u1", 0)]);
  });

  it("initialSessionState carries an empty checkpoint list", () => {
    expect(initialSessionState().checkpoints).toEqual([]);
  });
});