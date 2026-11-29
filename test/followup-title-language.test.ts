import { describe, expect, it } from "vitest";
import { loadPrompt, renderPrompt } from "../prompts/index.js";
import { buildFollowupPrompt } from "../shared/turn-followup.js";

/**
 * 会话标题必须跟随用户本次请求使用的语言，而不是被英文提示词外壳带偏。
 * 契约测试独立于 internal-prompt.test.ts（该文件由其它任务维护）。
 */
describe("AI session title language contract", () => {
  it("title template instructs the model to write in the user's language", () => {
    const template = loadPrompt("followup-title");
    expect(template).toContain("write the title in the language the user actually used");
    expect(template).toContain("The output language follows the user, never the prompt");
  });

  it("a Chinese request renders into a prompt that still carries the language constraint", () => {
    const request = "把安卓电视的预装应用精简掉，做成苹果风格的桌面启动器";
    const prompt = buildFollowupPrompt({ title: { request } });
    expect(prompt).toContain(request);
    expect(prompt).toContain("write the title in the language the user actually used");
  });

  it("keeps the length and format constraints intact", () => {
    const rendered = renderPrompt("followup-title", { request: "hello" });
    expect(rendered).toContain("6 to 10 words");
    expect(rendered).toContain("no quotes, no punctuation, no explanation");
  });
});
