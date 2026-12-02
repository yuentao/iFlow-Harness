import { describe, it, expect, afterEach } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { MEMORY_MARKER } from "../src/memory/files.js";
import { discoverMemoryFiles } from "../src/memory/discovery.js";

const dirs: string[] = [];

function tempDir(prefix: string): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), prefix));
  dirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
});

describe("memory discovery", () => {
  it("orders global, project ancestors, recursive matches and legacy", async () => {
    const home = tempDir("iflow-home-");
    const root = tempDir("iflow-ws-");
    const cwd = path.join(root, "packages", "app");
    const nested = path.join(root, "packages", "app", "src");
    mkdirSync(cwd, { recursive: true });
    mkdirSync(nested, { recursive: true });

    writeFileSync(path.join(home, "AGENTS.md"), "global agents", "utf8");
    writeFileSync(path.join(home, "IFLOW.md"), "global iflow", "utf8");
    writeFileSync(path.join(home, "memory.md"), "legacy", "utf8");
    writeFileSync(path.join(root, "AGENTS.md"), "root agents", "utf8");
    writeFileSync(path.join(cwd, "AGENTS.md"), "cwd agents", "utf8");
    writeFileSync(path.join(nested, "AGENTS.md"), "nested agents", "utf8");

    const files = await discoverMemoryFiles({
      cwd,
      workspaceRoots: [root],
      home,
      maxRecursiveFiles: 50,
    });

    const global = files.filter((f) => f.scope === "global");
    expect(global.map((f) => path.basename(f.path))).toEqual([
      "AGENTS.md", "IFLOW.md", "memories.md", "memory.md",
    ]);
    expect(global[0]!.role).toBe("primary");
    expect(global[0]!.injected).toBe(true);
    expect(global[1]!.role).toBe("additional");
    // The dedicated memories file is explicit, injected/editable, but never primary.
    expect(global[2]!.role).toBe("additional");
    expect(global[2]!.injected).toBe(true);
    expect(global[2]!.editable).toBe(true);
    expect(global[3]!.role).toBe("legacy");
    expect(global[3]!.injected).toBe(false);

    const project = files.filter((f) => f.scope === "project");
    expect(project.map((f) => path.relative(root, f.path).replace(/\\/g, "/"))).toEqual([
      "AGENTS.md",
      "packages/app/AGENTS.md",
      ".iflow/memories.md",
      "packages/app/src/AGENTS.md",
    ]);
    expect(project[1]!.role).toBe("primary");
    expect(project[2]!.role).toBe("additional");
    expect(project[2]!.path).toBe(path.join(root, ".iflow", "memories.md"));
    expect(project[3]!.role).toBe("hierarchy");
    expect(project.every((f) => f.injected)).toBe(true);
    expect(project.every((f) => f.editable)).toBe(true);

    expect(global[0]!.displayPath).toBe("~/.iflow/AGENTS.md");
    expect(project[1]!.displayPath).toBe("packages/app/AGENTS.md");
    expect(project[2]!.displayPath).toBe(".iflow/memories.md");
  });

  it("honors contextFileName override and reports a missing primary", async () => {
    const home = tempDir("iflow-home-");
    const root = tempDir("iflow-ws-");
    const files = await discoverMemoryFiles({
      cwd: root,
      workspaceRoots: [root],
      home,
      contextFileName: "MEMORY.md",
      maxRecursiveFiles: 0,
    });
    const global = files.filter((f) => f.scope === "global");
    expect(global.map((f) => path.basename(f.path))).toEqual(["MEMORY.md", "memories.md"]);
    expect(global[0]!.exists).toBe(false);
    expect(global[0]!.role).toBe("primary");
    expect(global[0]!.injected).toBe(false);

    const project = files.filter((f) => f.scope === "project");
    expect(project.map((f) => path.basename(f.path))).toEqual(["MEMORY.md", "memories.md"]);
    expect(project[0]!.exists).toBe(false);
    expect(project[0]!.role).toBe("primary");
  });

  it("adds dedicated memories files as explicit injected/editable entries without stealing primary", async () => {
    const home = tempDir("iflow-home-");
    const root = tempDir("iflow-ws-");
    // The `home` discovery hook already stands in for `~/.iflow` itself.
    const globalMemory = path.join(home, "memories.md");
    mkdirSync(path.join(root, ".iflow"), { recursive: true });
    const projectMemory = path.join(root, ".iflow", "memories.md");
    writeFileSync(globalMemory, `${MEMORY_MARKER}\n- global fact\n`, "utf8");
    writeFileSync(projectMemory, `${MEMORY_MARKER}\n- project fact\n`, "utf8");

    const files = await discoverMemoryFiles({
      cwd: root,
      workspaceRoots: [root],
      home,
      maxRecursiveFiles: 0,
    });
    const global = files.filter((f) => f.path === globalMemory);
    const project = files.filter((f) => f.path === projectMemory);
    expect(global).toHaveLength(1);
    expect(global[0]).toMatchObject({
      scope: "global", role: "additional", exists: true, injected: true, editable: true,
    });
    expect(project).toHaveLength(1);
    expect(project[0]).toMatchObject({
      scope: "project", role: "additional", exists: true, injected: true, editable: true,
    });
    // Neither dedicated file displaces the contextFileName primary.
    expect(files.find((f) => f.scope === "global" && f.role === "primary")?.path).toBe(
      path.join(home, "AGENTS.md"),
    );
    expect(files.find((f) => f.scope === "project" && f.role === "primary")?.path).toBe(
      path.join(root, "AGENTS.md"),
    );
    // Global memory is read before project memory.
    expect(files.indexOf(global[0]!)).toBeLessThan(files.indexOf(project[0]!));
  });

  it("does not scan the workspace when recursive discovery is disabled", async () => {
    const home = tempDir("iflow-home-");
    const root = tempDir("iflow-ws-");
    const nested = path.join(root, "nested");
    mkdirSync(nested, { recursive: true });
    writeFileSync(path.join(nested, "AGENTS.md"), "nested", "utf8");

    const files = await discoverMemoryFiles({
      cwd: root,
      workspaceRoots: [root],
      home,
      maxRecursiveFiles: 0,
    });
    expect(files.filter((f) => f.role === "hierarchy")).toHaveLength(0);
  });

  it("skips dot-prefixed directories in the recursive scan", async () => {
    const home = tempDir("iflow-home-");
    const root = tempDir("iflow-ws-");
    // Super Agent worktree copy (tool metadata tree) and a generic hidden dir.
    const worktree = path.join(root, ".iflow", "super", "worktrees", "wt");
    const hidden = path.join(root, ".hidden");
    const nested = path.join(root, "nested");
    mkdirSync(worktree, { recursive: true });
    mkdirSync(hidden, { recursive: true });
    mkdirSync(nested, { recursive: true });

    writeFileSync(path.join(worktree, "AGENTS.md"), "worktree copy", "utf8");
    writeFileSync(path.join(hidden, "AGENTS.md"), "hidden", "utf8");
    writeFileSync(path.join(nested, "AGENTS.md"), "nested", "utf8");

    const files = await discoverMemoryFiles({
      cwd: root,
      workspaceRoots: [root],
      home,
      maxRecursiveFiles: 50,
    });

    const hierarchy = files.filter((f) => f.role === "hierarchy");
    expect(hierarchy.map((f) => path.relative(root, f.path).replace(/\\/g, "/"))).toEqual([
      "nested/AGENTS.md",
    ]);
  });
});