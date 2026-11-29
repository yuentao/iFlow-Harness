import { describe, expect, it, vi } from "vitest";
import { loadPrompt, renderPrompt } from "../prompts/index.js";
import { clampSessionLabel } from "../shared/session-state.js";
import {
  buildFollowupPrompt,
  buildTitleRetryPrompt,
  detectTitleLanguage,
  resolveFollowupTitle,
  titleMatchesLanguage,
} from "../shared/turn-followup.js";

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

  it("an English request keeps only the generic language rule and the word length rule", () => {
    const request = "Refactor the login flow and add unit tests for the new PKCE helper";
    const prompt = buildFollowupPrompt({ title: { request } });
    expect(prompt).toContain(request);
    // Latin covers many languages — pinning English here would be wrong.
    expect(prompt).not.toContain("Write the title in");
    expect(prompt).toContain("write the title in the language the user actually used");
    expect(prompt).toContain("6 to 10 words");
    expect(prompt).not.toContain("8 to 20 characters");
    expect(detectTitleLanguage(request)).toBe("latin");
  });

  it("never forces English for other Latin-script requests", () => {
    for (const request of [
      "Corrige le bug de connexion et ajoute des tests",
      "Behebe den Anmeldefehler und füge Tests hinzu",
      "Corrige el error de inicio de sesión y añade pruebas",
    ]) {
      expect(detectTitleLanguage(request)).toBe("latin");
      const prompt = buildFollowupPrompt({ title: { request } });
      expect(prompt).not.toContain("Write the title in");
      expect(prompt).toContain("6 to 10 words");
      expect(prompt).toContain("write the title in the language the user actually used");
    }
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
    expect(buildFollowupPrompt({ title: { request: englishDominant } })).not.toContain("Write the title in");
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
      retryInstruction: "",
    });
    expect(rendered).toContain("6 to 10 words");
    expect(rendered).toContain("no quotes, no punctuation, no explanation");

    const withoutInstruction = renderPrompt("followup-title", {
      request: "hello",
      languageInstruction: "",
      lengthConstraint: "of 6 to 10 words",
      retryInstruction: "",
    });
    expect(withoutInstruction).not.toContain("Write the title in");
    expect(withoutInstruction).not.toMatch(/\n\n\n/);
  });
});

describe("generated title language verification", () => {
  it("titleMatchesLanguage checks the script with the same classifier as detection", () => {
    expect(titleMatchesLanguage("登录流程改造", "zh")).toBe(true);
    expect(titleMatchesLanguage("Refactor login flow", "zh")).toBe(false);
    expect(titleMatchesLanguage("ログイン修正", "ja")).toBe(true);
    expect(titleMatchesLanguage("ログイン", "zh")).toBe(false);
    expect(titleMatchesLanguage("新機能追加", "ja")).toBe(true); // kanji-only Japanese is valid
    expect(titleMatchesLanguage("로그인 수정", "ko")).toBe(true);
    expect(titleMatchesLanguage("Исправить вход", "ru")).toBe(true);
    expect(titleMatchesLanguage("إصلاح الخطأ", "ar")).toBe(true);
    // Latin / undetectable requests have no single script to enforce.
    expect(titleMatchesLanguage("Anything at all", "latin")).toBe(true);
    expect(titleMatchesLanguage("Anything at all", null)).toBe(true);
  });

  it("front-loads a non-English instruction into the retry prompt", () => {
    const request = "把登录流程改成 PKCE，并补上测试";
    const prompt = buildTitleRetryPrompt(request, "zh");
    const critical = prompt.indexOf("CRITICAL — OUTPUT LANGUAGE");
    expect(critical).toBeGreaterThanOrEqual(0);
    expect(critical).toBeLessThan(prompt.indexOf("[Title]"));
    expect(prompt).toContain("Do NOT use English");
    expect(prompt).toContain("Simplified Chinese");
    expect(prompt).toContain("Write the title in Simplified Chinese.");
    expect(prompt).toContain(request);
  });

  it("a Chinese request with an English title triggers exactly one retry", async () => {
    const request = "把安卓电视的预装应用精简掉，做成苹果风格的桌面启动器";
    const logs: string[] = [];
    let calls = 0;
    const resolution = await resolveFollowupTitle(
      request,
      "Clean up preinstalled apps",
      clampSessionLabel(request),
      async (prompt) => {
        calls += 1;
        expect(prompt).toContain("CRITICAL — OUTPUT LANGUAGE");
        expect(prompt).toContain("Do NOT use English");
        return "精简预装应用桌面";
      },
      (message) => logs.push(message),
    );
    expect(calls).toBe(1);
    expect(resolution.outcome).toBe("retry-accepted");
    expect(resolution.retried).toBe(true);
    expect(resolution.attempts).toBe(2);
    expect(resolution.title).toBe("精简预装应用桌面");
    expect(logs.some((line) => line.includes("retrying once"))).toBe(true);
  });

  it("a still-English retry falls back to the message-truncated title with no third call", async () => {
    const request = "把登录流程改成 PKCE，并补上测试";
    const fallback = clampSessionLabel(request);
    const logs: string[] = [];
    let calls = 0;
    const resolution = await resolveFollowupTitle(
      request,
      "Refactor login flow",
      fallback,
      async () => {
        calls += 1;
        return "Use PKCE for login flow";
      },
      (message) => logs.push(message),
    );
    expect(calls).toBe(1);
    expect(resolution.outcome).toBe("fallback");
    expect(resolution.retried).toBe(true);
    expect(resolution.attempts).toBe(2);
    expect(resolution.title).toBe(fallback);
    expect(logs.some((line) => line.includes("no third model call"))).toBe(true);
  });

  it("a correct first title never retries", async () => {
    const request = "把登录流程改成 PKCE，并补上测试";
    const generate = vi.fn(async () => "should not be called");
    const resolution = await resolveFollowupTitle(
      request,
      "登录改用 PKCE",
      clampSessionLabel(request),
      generate,
    );
    expect(generate).not.toHaveBeenCalled();
    expect(resolution.outcome).toBe("accept");
    expect(resolution.retried).toBe(false);
    expect(resolution.attempts).toBe(1);
    expect(resolution.title).toBe("登录改用 PKCE");
  });

  it("never retries for Latin-script requests", async () => {
    const request = "Corrige el error de inicio de sesión y añade pruebas";
    const generate = vi.fn(async () => "should not be called");
    const resolution = await resolveFollowupTitle(
      request,
      "Corrige el error",
      clampSessionLabel(request),
      generate,
    );
    expect(generate).not.toHaveBeenCalled();
    expect(resolution.outcome).toBe("accept");
    expect(resolution.attempts).toBe(1);
  });
});
