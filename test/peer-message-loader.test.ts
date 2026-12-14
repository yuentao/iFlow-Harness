import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const req = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const bundlePath = path.join(root, "vendor", "iflow-fork", "bundle", "iflow.js");
const loaderPath = path.join(root, "vendor", "iflow-fork", "bundle", "peer-message-loader.cjs");

interface LoaderPatch {
  id: string;
  anchor: string;
  replacement: string;
  sentinel: string;
}
interface Loader {
  deliver(server: unknown, params: unknown): { accepted: boolean; reason?: string };
  take(sessionId: string, parts: unknown[]): void;
  status(): { available: boolean; pending: unknown[] };
  PATCHES: readonly LoaderPatch[];
}

const loader = req(loaderPath) as Loader;
const source = readFileSync(bundlePath, "utf8");

function count(haystack: string, needle: string): number {
  if (!needle) return 0;
  let n = 0;
  let at = 0;
  while ((at = haystack.indexOf(needle, at)) !== -1) {
    n += 1;
    at += needle.length;
  }
  return n;
}

function envelope(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    messageId: "m1",
    fromId: "child-a",
    toId: "child-b",
    seq: 1,
    ts: 1700000000000,
    body: "fact: interface is ready",
    ...overrides,
  };
}

describe("peer-message-loader · vendoring PATCHES", () => {
  it("锚点唯一、sentinel 注入前后 round-trip，且 loader 从不 console 到 stdout", () => {
    expect(loader.PATCHES.map((p) => p.id)).toEqual(["peer-deliver-method", "peer-deliver-inject"]);
    for (const patch of loader.PATCHES) {
      expect(patch.anchor.length).toBeGreaterThan(0);
      expect(patch.replacement.length).toBeGreaterThan(0);
      expect(count(source, patch.anchor)).toBe(1);
      expect(count(source, patch.sentinel)).toBe(0);
      const patched = source.replace(patch.anchor, patch.replacement);
      expect(count(patched, patch.sentinel)).toBe(1);
      expect(count(patched, patch.replacement)).toBe(1);
    }
    const loaderSource = readFileSync(loaderPath, "utf8");
    expect(loaderSource).not.toMatch(/console\.(log|info|warn|error|debug)/);
  });

  it("方法表注入形状：新增 _iflow/peer/deliver case，复用 globalThis + require + no_loader 降级", () => {
    const patch = loader.PATCHES.find((p) => p.id === "peer-deliver-method")!;
    expect(patch.replacement).toContain('case"_iflow/peer/deliver":{');
    expect(patch.replacement).toContain('require("./peer-message-loader.cjs")');
    expect(patch.replacement).toContain("globalThis.__iflowPeerDeliver");
    expect(patch.replacement).toContain('o?.deliver?.(r,a)||{accepted:!1,reason:"no_loader"}');
    expect(patch.replacement).toContain("default:throw El.methodNotFound(s)}");
  });

  it("主回合注入形状：仅向 l.parts 追加文本块，不碰 functionResponse/promptId/abortSignal", () => {
    const patch = loader.PATCHES.find((p) => p.id === "peer-deliver-inject")!;
    expect(patch.anchor).toBe('l={role:"user",parts:p}');
    expect(patch.replacement).toContain("globalThis.__iflowPeerDeliver?.take?.(this.id,l.parts)");
    expect(patch.replacement).toContain("(()=>{try{");
    expect(patch.replacement).toContain("}catch{}})()");
    for (const forbidden of ["functionResponse", "promptId", "abortSignal", "e.signal=", "l=", "p="]) {
      if (forbidden === "l=" || forbidden === "p=") continue; // 锚点自身保留了 l= 赋值
      expect(patch.replacement).not.toContain(forbidden);
    }
  });
});

describe("peer-message-loader · deliver/take 运行时行为", () => {
  it("accepted 后 take 只追加纯文本块，带清晰发件人分隔标记，不改原有 parts", () => {
    const sid = "s-inject-ok";
    const server = { sessions: new Map([[sid, {}]]) };
    expect(loader.deliver(server, { sessionId: sid, envelope: envelope() })).toEqual({ accepted: true });
    const existing = { type: "text", text: "tool result" };
    const parts: unknown[] = [existing];
    loader.take(sid, parts);
    expect(parts[0]).toBe(existing);
    expect(parts).toHaveLength(2);
    const block = parts[1] as { type: string; text: string };
    expect(block.type).toBe("text");
    expect(block.text).toContain("[peer message from child-a seq 1]");
    expect(block.text).toContain("fact: interface is ready");
    // 已被 take 消费：下一轮不再重复注入。
    const next: unknown[] = [];
    loader.take(sid, next);
    expect(next).toHaveLength(0);
  });

  it("messageId 去重、seq 单调、body 上限、未知 session 与 disabled 都有明确负答复", () => {
    const sid = "s-guards";
    const server = { sessions: new Map([[sid, {}]]) };
    const first = envelope({ messageId: "g1", seq: 1, body: "first" });
    expect(loader.deliver(server, { sessionId: sid, envelope: first })).toEqual({ accepted: true });
    expect(loader.deliver(server, { sessionId: sid, envelope: envelope({ messageId: "g1", seq: 2, body: "again" }) }))
      .toEqual({ accepted: false, reason: "duplicate" });
    expect(loader.deliver(server, { sessionId: sid, envelope: envelope({ messageId: "g2", seq: 1, body: "stale" }) }))
      .toEqual({ accepted: false, reason: "out_of_order" });
    expect(loader.deliver(server, { sessionId: sid, envelope: envelope({ messageId: "g3", seq: 2, body: "x".repeat(2001) }) }))
      .toEqual({ accepted: false, reason: "too_large" });
    expect(loader.deliver(server, { sessionId: "missing", envelope: envelope({ messageId: "g4" }) }))
      .toEqual({ accepted: false, reason: "not_found" });
    expect(loader.deliver(server, { sessionId: sid, envelope: envelope({ messageId: "g5", body: "" }) }))
      .toEqual({ accepted: false, reason: "not_found" });
  });

  it("没有 loader（globalThis 上没有函数）时 take 是 no-op，不抛错", () => {
    const noop = (globalThis as Record<string, unknown>).__iflowPeerDeliver;
    expect(typeof noop).toBe("undefined");
    const parts: unknown[] = [{ type: "text", text: "unchanged" }];
    expect(() => {
      // 模拟注入点的可调用链：undefined 上做可选调用什么也不发生。
      (noop as { take?: (s: string, p: unknown[]) => void } | undefined)?.take?.("s-no-loader", parts);
    }).not.toThrow();
    expect(parts).toHaveLength(1);
  });
});
