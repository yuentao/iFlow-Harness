import { describe, expect, it } from "vitest";
import { loadPrompt } from "../prompts/index.js";

const INIT_PROMPTS = ["init-index", "init-index-incremental"] as const;

describe("init-index prompt contract: root structure & index references", () => {
  it.each(INIT_PROMPTS)("%s requires the # Project Index heading and ## sections", (name) => {
    const prompt = loadPrompt(name);
    expect(prompt).toContain("# Project Index");
    expect(prompt).toContain("## Modules");
    expect(prompt).toContain("## Groups");
    expect(prompt).toMatch(/second-level heading/);
  });

  it.each(INIT_PROMPTS)(
    "%s requires backticked plain-text index references and forbids `@` imports inside the index",
    (name) => {
      const prompt = loadPrompt(name);
      // The reference forms are backticked plain-text paths, NOT `@` pointers.
      expect(prompt).toContain("`modules/<id>.md`");
      expect(prompt).toContain("`groups/<dir>.md`");
      expect(prompt).toContain("`symbols.md`");
      expect(prompt).toContain("`deps.md`");
      // Must explain that references are relative to the containing file's
      // directory.
      expect(prompt).toMatch(/relative to the directory of the file/);
      // Must state the `@` import is forbidden inside the index and explain
      // why (recursive inlining blows the context).
      expect(prompt).toMatch(/recursively inline/i);
      expect(prompt).toMatch(/blow the context window/i);
      // The one remaining `@` import is the AGENTS.md entry.
      expect(prompt).toContain("@.iflow/index/root.md");
      expect(prompt).toMatch(/the ONLY `@` import|the one `@` import/i);
      expect(prompt).toMatch(/bare source path/i);
      expect(prompt).toContain("Correct example");
      expect(prompt).toContain("Counter-example");
      expect(prompt).toContain("FORBIDDEN");
    },
  );

  it.each(INIT_PROMPTS)("%s no longer advertises the legacy @ pointer forms as correct", (name) => {
    const prompt = loadPrompt(name);
    // The old `@modules/<id>.md` / `@groups/<dir>.md` reference forms must be
    // gone (they now trigger CLI recursive inlining).
    expect(prompt).not.toContain("`@modules/<id>.md`");
    expect(prompt).not.toContain("`@groups/<dir>.md`");
    expect(prompt).not.toContain("`@symbols.md`");
    expect(prompt).not.toContain("`@deps.md`");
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