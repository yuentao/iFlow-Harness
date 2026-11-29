import { describe, expect, it } from "vitest";
import { loadPrompt, renderPrompt } from "../prompts/index.js";
import { buildFollowupPrompt, detectTitleLanguage } from "../shared/turn-followup.js";

/**
 * 会话标题必须跟随用户本次请求使用的语言，而不是被英文提示词外壳带偏。
 * 上一轮只加了一句泛泛的 Language 约束仍然实测产出英文标题，因此现在
 * 由宿主按字符确定性检测语言并注入显式指令，这里钉住整条链路的行为。
 */
describe("AI session title language contract", () => {
  it("title template still carries the generic language constraint", () => {
    const template = loadPrompt("followup-title");
    expect(template).toContain("write the title in the language the user actually used");
    expect(template).toContain("The output language follows the user, never the prompt");
  });

  it("a Chinese request pins Simplified Chinese and drops the English length rule", () => {
    const request = "把安卓电视的预装应用精简掉，做成苹果风格的桌面启动器";
    const prompt = buildFollowupPrompt({ title: { request } });
    expect(prompt).toContain(request);
    expect(prompt).toContain("Write the title in Simplified Chinese.");
    expect(prompt).toContain("8 to 20 characters");
    expect(prompt).not.toContain("6 to 10 words");
    expect(detectTitleLanguage(request)).toBe("zh");
  });

  it("an English request pins English with the word-based length rule", () => {
    const request = "Refactor the login flow and add unit tests for the new PKCE helper";
    const prompt = buildFollowupPrompt({ title: { request } });
    expect(prompt).toContain("Write the title in English.");
    expect(prompt).toContain("6 to 10 words");
    expect(prompt).not.toContain("8 to 20 characters");
    expect(detectTitleLanguage(request)).toBe("latin");
  });

  it("pins Japanese for kana-bearing requests", () => {
    const request = "ログイン画面のエラーを修正してテストを追加してください";
    expect(buildFollowupPrompt({ title: { request } })).toContain("Write the title in Japanese.");
    expect(detectTitleLanguage(request)).toBe("ja");
  });

  it("pins Korean for Hangul requests", () => {
    const request = "로그인 오류를 수정하고 테스트를 추가해 주세요";
    expect(buildFollowupPrompt({ title: { request } })).toContain("Write the title in Korean.");
    expect(detectTitleLanguage(request)).toBe("ko");
  });

  it("pins Russian for Cyrillic requests", () => {
    const request = "Исправить ошибку входа и добавить тесты для авторизации";
    expect(buildFollowupPrompt({ title: { request } })).toContain("Write the title in Russian.");
    expect(detectTitleLanguage(request)).toBe("ru");
  });

  it("picks the dominant language by character count in mixed text", () => {
    const chineseDominant = "把登录流程改成 PKCE 并补充测试 A B C";
    expect(detectTitleLanguage(chineseDominant)).toBe("zh");
    expect(buildFollowupPrompt({ title: { request: chineseDominant } })).toContain("Write the title in Simplified Chinese.");

    const englishDominant = "fix the login flow and add tests for PKCE 登录";
    expect(detectTitleLanguage(englishDominant)).toBe("latin");
    expect(buildFollowupPrompt({ title: { request: englishDominant } })).toContain("Write the title in English.");
  });

  it("adds no explicit language instruction for code or placeholders", () => {
    for (const request of ["const foo = () => { return 42; }", "```js\nconst x = 1;\n```", "{{request}}"]) {
      expect(detectTitleLanguage(request)).toBeNull();
      const prompt = buildFollowupPrompt({ title: { request } });
      expect(prompt).not.toContain("Write the title in");
    }
  });

  it("keeps the format constraint and removable placeholder line intact", () => {
    const rendered = renderPrompt("followup-title", {
      request: "hello",
      languageInstruction: "Write the title in English.",
      lengthConstraint: "of 6 to 10 words",
    });
    expect(rendered).toContain("6 to 10 words");
    expect(rendered).toContain("no quotes, no punctuation, no explanation");

    const withoutInstruction = renderPrompt("followup-title", {
      request: "hello",
      languageInstruction: "",
      lengthConstraint: "of 6 to 10 words",
    });
    expect(withoutInstruction).not.toContain("Write the title in");
    expect(withoutInstruction).not.toMatch(/\n\n\n/);
  });
});