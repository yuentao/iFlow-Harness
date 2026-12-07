/**
 * Windows stdio spawn resolution — hermetic tests for the npx ENOENT bug.
 *
 * The resolver is a pure function with an injected `exists` + environment, so
 * the exact Windows code path runs on macOS/ubuntu CI too (no `runIf(win32)`
 * gate that would leave the root cause untested in CI).
 */
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildStdioSpawnSpec, lookupWindowsCommand } from "../src/acp/mcp-broker.js";

const tempDirs: string[] = [];
afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  }
});

function dirWith(...files: string[]): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "iflow-win-spawn-"));
  tempDirs.push(dir);
  for (const file of files) writeFileSync(path.join(dir, file), "");
  return dir;
}

function lookup(command: string, dir: string) {
  return lookupWindowsCommand(command, {
    pathExt: ".COM;.EXE;.BAT;.CMD",
    pathValue: dir,
    delimiter: path.delimiter,
    exists: existsSync,
  });
}

describe("Windows npx 解析：无扩展名 shim 不得被执行", () => {
  it("PATH 中同时存在无扩展 shim 与 npx.cmd 时选后者", () => {
    const dir = dirWith("npx", "npx.cmd");
    const result = lookup("npx", dir);
    expect(result.resolved).toBe(path.join(dir, "npx.cmd"));
    // 裸名 shim 根本不在候选里 —— 它不能被 CreateProcess 执行。
    expect(result.candidates).not.toContain(path.join(dir, "npx"));
    expect(result.candidates).toContain(path.join(dir, "npx.exe"));
  });

  it("只有无扩展 shim 时给清晰错误（含候选路径与建议），而不是静默 spawn ENOENT", () => {
    const dir = dirWith("npx");
    const result = lookup("npx", dir);
    expect(result.resolved).toBeNull();
    expect(result.candidates).toEqual([
      path.join(dir, "npx.com"),
      path.join(dir, "npx.exe"),
      path.join(dir, "npx.bat"),
      path.join(dir, "npx.cmd"),
    ]);

    let thrown: unknown;
    try {
      buildStdioSpawnSpec("npx", ["-y", "server"], {
        platform: "win32",
        lookup: (command) => lookup(command, dir),
      });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(Error);
    const message = thrown instanceof Error ? thrown.message : String(thrown);
    expect(message).toContain('"npx"');
    expect(message).toContain("已尝试");
    expect(message).toContain(path.join(dir, "npx.cmd"));
    expect(message).toContain('"npx.cmd"');
    expect(message).not.toContain("ENOENT");
  });

  it(".cmd 走 cmd.exe /d /s /c，且参数引号安全（空格与双引号）", () => {
    const resolved = path.join("C:", "Program Files", "npx.cmd");
    const spec = buildStdioSpawnSpec("npx", ["-y", "pkg with space", 'say "hi"'], {
      platform: "win32",
      comspec: "cmd.exe",
      lookup: () => ({ resolved, candidates: [] }),
    });
    expect(spec.command).toBe("cmd.exe");
    expect(spec.args.slice(0, 3)).toEqual(["/d", "/s", "/c"]);
    // quoteWindowsArg: 含空格/引号的 token 包一层双引号，内部双引号翻倍。
    const expectedLine = [
      `"${resolved}"`,
      "-y",
      '"pkg with space"',
      '"say ""hi"""',
    ].join(" ");
    expect(spec.args[3]).toBe(expectedLine);
  });

  it("已经是 .exe 的命令按原逻辑解析；非 win32 平台原样返回", () => {
    const dir = dirWith("node.exe");
    expect(lookup("node.exe", dir).resolved).toBe(path.join(dir, "node.exe"));

    const spec = buildStdioSpawnSpec("npx", ["-y", "x"], {
      platform: "linux",
      lookup: () => ({ resolved: null, candidates: [] }),
    });
    expect(spec).toEqual({ command: "npx", args: ["-y", "x"] });
  });
});
