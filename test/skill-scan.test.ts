import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AssetsStateUi, HostToWebview } from "../shared/messages.js";
import {
  isSkillRelativePath,
  parseFrontmatter,
  parseSkillInvocation,
  readSkillDescriptor,
  skillFilePath,
  skillRoots,
  withSkillVisibility,
} from "../shared/skill-scan.js";
import { AssetsService } from "../src/assets/service.js";
import { resolveSkill, scanSkills } from "../src/skills/service.js";

const dirs: string[] = [];

function tempDir(prefix: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), prefix));
  dirs.push(dir);
  return dir;
}

function writeSkill(root: string, dir: string, raw: string): void {
  const skillDir = path.join(root, dir);
  mkdirSync(skillDir, { recursive: true });
  writeFileSync(path.join(skillDir, "SKILL.md"), raw, "utf8");
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  }
});

describe("skill root descriptor table", () => {
  it("lists the global root first and adds the project root only with a cwd", () => {
    const home = tempDir("iflow-scan-home-");
    const cwd = tempDir("iflow-scan-ws-");
    expect(skillRoots(home, cwd)).toEqual([
      { scope: "global", dir: path.join(home, "skills") },
      { scope: "project", dir: path.join(cwd, ".iflow", "skills") },
    ]);
    expect(skillRoots(home, null)).toEqual([
      { scope: "global", dir: path.join(home, "skills") },
    ]);
  });

  it("recognises only one-level SKILL.md files", () => {
    expect(isSkillRelativePath("pdf/SKILL.md")).toBe(true);
    expect(isSkillRelativePath("pdf/skill.md")).toBe(true);
    expect(isSkillRelativePath("pdf/deep/SKILL.md")).toBe(false);
    expect(isSkillRelativePath("SKILL.md")).toBe(false);
    expect(isSkillRelativePath("pdf/helper.md")).toBe(false);
    const root = tempDir("iflow-scan-path-");
    expect(skillFilePath(root, "pdf")).toBe(path.join(root, "pdf", "SKILL.md"));
  });
});

describe("frontmatter boundary and skill descriptor", () => {
  it("reads quoted scalars and list continuations, then strips the body", () => {
    const parsed = parseFrontmatter(
      '---\r\nname: "pdf forms"\r\ndescription: PDF\r\nallowed-tools:\r\n  - Read\r\n  - Edit\r\n...\r\nBody line',
    );
    expect(parsed.meta["name"]).toEqual(["pdf forms"]);
    expect(parsed.meta["description"]).toEqual(["PDF"]);
    expect(parsed.meta["allowed-tools"]).toEqual(["Read", "Edit"]);
    expect(parsed.body).toBe("Body line");
  });

  it("treats a missing frontmatter block as plain text with no name", () => {
    const raw = "# just a heading\n\nbody\n";
    expect(parseFrontmatter(raw)).toEqual({ meta: {}, body: raw });
    const descriptor = readSkillDescriptor(raw);
    expect(descriptor.enabled).toBe(false);
    expect(descriptor.name).toBeNull();
    expect(descriptor.content).toBe(raw.trim());
  });

  it("keeps spaces in the frontmatter name and disables nameless skills", () => {
    const named = readSkillDescriptor("---\nname: pdf forms\ndescription: 表单\n---\n\n正文\n");
    expect(named).toEqual({
      name: "pdf forms",
      description: "表单",
      content: "正文",
      enabled: true,
    });
    expect(readSkillDescriptor("---\ndescription: 无名\n---\n正文").enabled).toBe(false);
  });
});

describe("visibility is one pure rule for both consumers", () => {
  it("globals win by frontmatter name and nameless skills are disabled", () => {
    const decisions = withSkillVisibility([
      { scope: "global" as const, name: "pdf forms", label: "g" },
      { scope: "project" as const, name: "pdf forms", label: "p" },
      { scope: "project" as const, name: "solo", label: "s" },
      { scope: "global" as const, name: null, label: "broken" },
    ]);
    expect(decisions.map((d) => [d.item.label, d.visibility, d.loaded])).toEqual([
      ["g", "loaded", true],
      ["p", "shadowed", false],
      ["s", "loaded", true],
      ["broken", "disabled", false],
    ]);
  });
});

describe("/skill invocation parsing", () => {
  it("keeps the historical space form", () => {
    expect(parseSkillInvocation("/skill pdf 提取表格")).toEqual({ name: "pdf", args: "提取表格" });
    expect(parseSkillInvocation("/skill pdf")).toEqual({ name: "pdf", args: "" });
    expect(parseSkillInvocation("/skill")).toBeNull();
    expect(parseSkillInvocation("/skills pdf")).toBeNull();
  });

  it("takes the whole segment after `skill:` so names with spaces survive", () => {
    expect(parseSkillInvocation("/skill:pdf forms 提取表格")).toEqual({
      name: "pdf forms 提取表格",
      args: "",
    });
    expect(parseSkillInvocation("  /SKILL:pdf forms  ")).toEqual({ name: "pdf forms", args: "" });
  });

  it("longest-matches a registered frontmatter name before splitting args", () => {
    expect(parseSkillInvocation("/skill pdf forms 提取", ["pdf", "pdf forms"])).toEqual({
      name: "pdf forms",
      args: "提取",
    });
    expect(parseSkillInvocation("/skill pdf 提取", ["pdf", "pdf forms"])).toEqual({
      name: "pdf",
      args: "提取",
    });
  });
});

describe("/skill resolution and asset cards agree on the same SKILL.md", () => {
  it("global wins by frontmatter name even when the directory names differ", async () => {
    const home = tempDir("iflow-scan-home-");
    const cwd = tempDir("iflow-scan-ws-");
    writeSkill(path.join(home, "skills"), "global-dir", "---\nname: pdf forms\n---\n\n全局正文\n");
    writeSkill(path.join(cwd, ".iflow", "skills"), "project-dir", "---\nname: pdf forms\n---\n\n项目正文\n");
    writeSkill(path.join(home, "skills"), "nameless", "---\ndescription: 无名\n---\n\n正文\n");
    const roots = skillRoots(home, cwd);

    const resolved = await resolveSkill(roots, "pdf forms");
    expect(resolved?.scope).toBe("global");
    expect(resolved?.content).toBe("全局正文");
    expect((await scanSkills(roots)).map((skill) => skill.name)).toEqual(["pdf forms"]);

    const messages: HostToWebview[] = [];
    const service = new AssetsService({
      home,
      getCwd: () => cwd,
      getWorkspaceRoots: () => [cwd],
      post: (message) => messages.push(message),
      log: { info: () => {}, warn: () => {} },
    });
    await service.sendState();
    const reply = messages.find(
      (m): m is Extract<HostToWebview, { type: "assetsState" }> => m.type === "assetsState",
    );
    const state = reply?.state as AssetsStateUi | undefined;
    expect(state).toBeDefined();
    // The nameless SKILL.md is skipped by BOTH consumers.
    expect(state!.skills).toHaveLength(2);
    expect(state!.skills.find((s) => s.scope === "global")?.shadowed ?? false).toBe(false);
    expect(state!.skills.find((s) => s.scope === "project")?.shadowed).toBe(true);
  });

  it("a colon-form invocation resolves a space-named skill end to end", async () => {
    const home = tempDir("iflow-scan-home-");
    writeSkill(path.join(home, "skills"), "forms-dir", "---\nname: pdf forms\n---\n\n正文\n");
    const call = parseSkillInvocation("/skill:pdf forms");
    expect(call).toEqual({ name: "pdf forms", args: "" });
    const skill = await resolveSkill(skillRoots(home, null), call!.name);
    expect(skill?.name).toBe("pdf forms");
    expect(skill?.content).toBe("正文");
  });
});

