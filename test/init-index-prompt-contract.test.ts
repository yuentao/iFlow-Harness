import { describe, expect, it } from "vitest";
import { loadPrompt } from "../prompts/index.js";

const INIT_PROMPTS = ["init-index", "init-index-incremental"] as const;

describe("init-index prompt contract: root structure & index pointers", () => {
  it.each(INIT_PROMPTS)("%s requires the # 项目索引 heading and ## sections", (name) => {
    const prompt = loadPrompt(name);
    expect(prompt).toContain("# 项目索引");
    expect(prompt).toContain("## 模块");
    expect(prompt).toContain("## 分组");
    expect(prompt).toMatch(/second-level heading/);
  });

  it.each(INIT_PROMPTS)("%s requires root-relative @ pointer forms and forbids bare source paths", (name) => {
    const prompt = loadPrompt(name);
    expect(prompt).toContain("@modules/<id>.md");
    expect(prompt).toContain("@groups/<dir>.md");
    expect(prompt).toContain("@symbols.md");
    expect(prompt).toContain("@deps.md");
    // Must explicitly explain that pointers are relative to the containing
    // file's directory, and forbid the old workspace-relative form.
    expect(prompt).toMatch(/relative to the directory of the file/);
    expect(prompt).toMatch(/@\.iflow\/index\/(modules|groups)\/x\.md/);
    expect(prompt).toMatch(/\.iflow\/index\/\.iflow\/index\//);
    expect(prompt).toContain("never emit that form here");
    expect(prompt).toMatch(/bare source path/i);
    expect(prompt).toContain("Correct example");
    expect(prompt).toContain("Counter-example");
    expect(prompt).toContain("FORBIDDEN");
  });
});

describe("init-index prompt contract: symbols/deps are host-generated", () => {
  it.each(INIT_PROMPTS)("%s states symbols/deps are host-generated and must not be emitted", (name) => {
    const prompt = loadPrompt(name);
    expect(prompt).toMatch(/host-(?:written|generated)/i);
    expect(prompt).toMatch(/statically extract/i);
    expect(prompt).toMatch(/do NOT emit/i);
    expect(prompt).toMatch(/ignored by the host/i);
    expect(prompt).toMatch(/wastes output tokens/i);
  });

  it.each(INIT_PROMPTS)("%s drops the old model-owned symbols/deps coverage mandate", (name) => {
    const prompt = loadPrompt(name);
    expect(prompt).not.toMatch(/MUST contain one line for every symbol/i);
    expect(prompt).not.toMatch(/WHOLE-FILE bodies/i);
    expect(prompt).not.toMatch(/merge, never replace with a batch subset/i);
    expect(prompt).not.toMatch(/"symbols"\s*:/);
    expect(prompt).not.toMatch(/"deps"\s*:/);
  });
});

describe("init-index prompt contract: JSON keys reflect host-owned symbols/deps", () => {
  it("full prompt keeps root/moduleCards/incomplete and omits symbols/deps from the JSON example", () => {
    const prompt = loadPrompt("init-index");
    for (const key of ['"root"', '"moduleCards"', '"incomplete"']) {
      expect(prompt).toContain(key);
    }
    expect(prompt).not.toMatch(/"symbols"\s*:/);
    expect(prompt).not.toMatch(/"deps"\s*:/);
  });

  it("incremental prompt keeps upsertCards/removePaths/root/incomplete and omits symbols/deps", () => {
    const prompt = loadPrompt("init-index-incremental");
    for (const key of ['"upsertCards"', '"removePaths"', '"root"', '"incomplete"']) {
      expect(prompt).toContain(key);
    }
    expect(prompt).not.toMatch(/"symbols"\s*:/);
    expect(prompt).not.toMatch(/"deps"\s*:/);
  });
});
