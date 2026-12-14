/**
 * QQ 子会话 → 主任务归属映射的持久化：落盘 / 恢复 / 目标缺失静默降级。
 */
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  loadQqSuperTaskMap,
  parseQqSuperTaskMap,
  QqSuperSessionTaskMap,
  QQ_SUPER_TASK_MAP_FILE,
  restoreQqSuperTaskMap,
  saveQqSuperTaskMap,
} from "../src/panel/qq-host.js";

const roots: string[] = [];
async function tempRoot(): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), "iflow-qq-map-"));
  roots.push(root);
  return root;
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("QQ 归属映射落盘 / 恢复", () => {
  it("写入后重新读取，归属在「重启」后仍完整", async () => {
    const root = await tempRoot();
    await saveQqSuperTaskMap(root, [
      ["super-a", "T-a"],
      ["super-b", "T-b"],
    ]);
    expect(await loadQqSuperTaskMap(root)).toEqual([
      ["super-a", "T-a"],
      ["super-b", "T-b"],
    ]);
    // 全新的一份 Map + 重新读盘，等价于进程重启后重建宿主现场。
    const fresh = new Map<string, string>();
    expect(restoreQqSuperTaskMap(fresh, await loadQqSuperTaskMap(root))).toBe(2);
    expect(fresh.get("super-a")).toBe("T-a");
    expect(fresh.get("super-b")).toBe("T-b");
  });

  it("目标子会话缺失时静默降级为无归属，不报错也不错配", async () => {
    const root = await tempRoot();
    await saveQqSuperTaskMap(root, [
      ["alive", "T-alive"],
      ["gone", "T-gone"],
    ]);
    // 存在性判定在 get() 时惰性执行；映射原样恢复（不因启动早期子会话未载入而丢）。
    const map = new QqSuperSessionTaskMap(() => {}, (sid) => sid === "alive");
    expect(restoreQqSuperTaskMap(map, await loadQqSuperTaskMap(root))).toBe(2);
    expect(map.get("alive")).toBe("T-alive");
    expect(map.get("gone")).toBeUndefined();
  });

  it("文件缺失 / 坏 JSON / 形状不对一律按空处理，不抛错", async () => {
    const root = await tempRoot();
    expect(await loadQqSuperTaskMap(root)).toEqual([]);
    const target = path.join(root, QQ_SUPER_TASK_MAP_FILE);
    await writeFile(target, "{broken", "utf8");
    expect(await loadQqSuperTaskMap(root)).toEqual([]);
    await writeFile(target, JSON.stringify({ entries: "nope" }), "utf8");
    expect(await loadQqSuperTaskMap(root)).toEqual([]);
    expect(parseQqSuperTaskMap(null)).toEqual([]);
  });

  it("set/delete 触发落盘回调；重复写入同一值不触发", () => {
    const onChange = vi.fn();
    const map = new QqSuperSessionTaskMap(onChange);
    map.set("s1", "T-1");
    map.set("s1", "T-1");
    expect(onChange).toHaveBeenCalledTimes(1);
    map.set("s1", "T-2");
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(map.delete("s1")).toBe(true);
    expect(onChange).toHaveBeenCalledTimes(3);
    expect(map.delete("s1")).toBe(false);
    expect(onChange).toHaveBeenCalledTimes(3);
  });
});
