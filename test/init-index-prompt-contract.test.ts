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

  it.each(INIT_PROMPTS)("%s requires @.iflow/index pointer forms and forbids bare source paths", (name) => {
    const prompt = loadPrompt(name);
    expect(prompt).toContain("@.iflow/index/modules/<id>.md");
    expect(prompt).toContain("@.iflow/index/groups/<dir>.md");
    expect(prompt).toContain("@.iflow/index/symbols.md");
    expect(prompt).toContain("@.iflow/index/deps.md");
    expect(prompt).toMatch(/bare source path/i);
    expect(prompt).toContain("Correct example");
    expect(prompt).toContain("Counter-example");
    expect(prompt).toContain("FORBIDDEN");
  });
});

describe("init-index prompt contract: symbols/deps coverage", () => {
  it("full prompt requires whole-repository symbols and cross-top-level deps", () => {
    const prompt = loadPrompt("init-index");
    expect(prompt).toMatch(/entire file tree/i);
    expect(prompt).toMatch(/whole repository/i);
    expect(prompt).toMatch(/DIFFERENT top-level directories/);
    expect(prompt).toContain("src/...` → `shared/...");
  });

  it("incremental prompt requires merging prior entries, not a batch subset", () => {
    const prompt = loadPrompt("init-index-incremental");
    expect(prompt).toMatch(/WHOLE-FILE bodies/i);
    expect(prompt).toMatch(/full merged content/i);
    expect(prompt).toMatch(/batch subset/i);
    expect(prompt).toMatch(/cross-top-level-directory edges/i);
  });
});

describe("init-index prompt contract: JSON keys unchanged", () => {
  it("full prompt keeps root/moduleCards/symbols/deps/incomplete", () => {
    const prompt = loadPrompt("init-index");
    for (const key of ['"root"', '"moduleCards"', '"symbols"', '"deps"', '"incomplete"']) {
      expect(prompt).toContain(key);
    }
  });

  it("incremental prompt keeps upsertCards/removePaths/root/symbols/deps/incomplete", () => {
    const prompt = loadPrompt("init-index-incremental");
    for (const key of ['"upsertCards"', '"removePaths"', '"root"', '"symbols"', '"deps"', '"incomplete"']) {
      expect(prompt).toContain(key);
    }
  });
});
