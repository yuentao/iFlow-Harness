import { describe, expect, it, vi } from "vitest";
import { loadPrompt, renderPrompt } from "../prompts/index.js";
import { clampSessionLabel } from "../shared/session-state.js";
import { buildFollowupPrompt, buildTitleRetryPrompt, resolveFollowupTitle } from "../shared/turn-followup.js";

/**
 * 会话标题语言只读语言设置（locale），不再从请求文本做字符/词数推断。
 * 上一版把「中文夹英文技术术语」误判成 latin 并产出英文标题，这里钉住
 * locale → 提示词约束 → 生成后校验 → 一次重试/回退 的整条链路。
 */
describe("AI session title language follows the configured locale", () => {
  it("title template still carries the generic language constraint", () => {
    const template = loadPrompt("followup-title");
    expect(template).toContain("write the title in the language the user actually used");
    expect(template).toContain("The output language follows the user, never the prompt");
  });

  it("zh-cn pins Simplified Chinese and uses the character-count constraint", () => {
    const request = "把安卓电视的预装应用精简掉，做成苹果风格的桌面启动器";
    const prompt = buildFollowupPrompt({ title: { request, locale: "zh-cn" } });
    expect(prompt).toContain(request);
    expect(prompt).toContain("Write the title in Simplified Chinese.");
    expect(prompt).toContain("8 to 20 characters");
    expect(prompt).not.toContain("6 to 10 words");
  });

  it("the zh-CN setting value normalises to Simplified Chinese", () => {
    const prompt = buildFollowupPrompt({ title: { request: "anything", locale: "zh-CN" } });
    expect(prompt).toContain("Write the title in Simplified Chinese.");
    expect(prompt).toContain("8 to 20 characters");
  });

  it("zh-tw pins Traditional Chinese with the character-count constraint", () => {
    const prompt = buildFollowupPrompt({ title: { request: "修正登入流程", locale: "zh-tw" } });
    expect(prompt).toContain("Write the title in Traditional Chinese.");
    expect(prompt).toContain("8 to 20 characters");
    expect(prompt).not.toContain("6 to 10 words");
  });

  it.each([
    ["ja", "Japanese", true],
    ["ko", "Korean", true],
    ["ru", "Russian", false],
    ["ar", "Arabic", false],
  ] as const)("locale=%s pins %s with the correct length rule", (locale, name, cjk) => {
    const prompt = buildFollowupPrompt({ title: { request: "a request", locale } });
    expect(prompt).toContain(`Write the title in ${name}.`);
    if (cjk) {
      expect(prompt).toContain("8 to 20 characters");
      expect(prompt).not.toContain("6 to 10 words");
    } else {
      expect(prompt).toContain("6 to 10 words");
      expect(prompt).not.toContain("8 to 20 characters");
    }
  });

  it("en pins English but never Chinese, and keeps the word-count constraint", () => {
    const prompt = buildFollowupPrompt({ title: { request: "Refactor the login flow", locale: "en" } });
    expect(prompt).toContain("Write the title in English.");
    expect(prompt).not.toContain("Simplified Chinese");
    expect(prompt).not.toContain("Traditional Chinese");
    expect(prompt).toContain("6 to 10 words");
    expect(prompt).not.toContain("8 to 20 characters");
  });

  it("an unknown locale keeps only the generic rule and the word-count constraint", () => {
    const prompt = buildFollowupPrompt({ title: { request: "Corrige le bug de connexion", locale: "fr" } });
    expect(prompt).not.toContain("Write the title in");
    expect(prompt).toContain("write the title in the language the user actually used");
    expect(prompt).toContain("6 to 10 words");
  });

  it("an absent locale keeps the generic rule (no explicit language pinned)", () => {
    const prompt = buildFollowupPrompt({ title: { request: "hello" } });
    expect(prompt).not.toContain("Write the title in");
    expect(prompt).toContain("6 to 10 words");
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

describe("generated title verification is locale-driven", () => {
  it("front-loads a non-English instruction into the retry prompt", () => {
    const request = "把登录流程改成 PKCE，并补上测试";
    const prompt = buildTitleRetryPrompt(request, "zh-cn");
    const critical = prompt.indexOf("CRITICAL — OUTPUT LANGUAGE");
    expect(critical).toBeGreaterThanOrEqual(0);
    expect(critical).toBeLessThan(prompt.indexOf("[Title]"));
    expect(prompt).toContain("Do NOT use English");
    expect(prompt).toContain("Simplified Chinese");
    expect(prompt).toContain(request);
  });

  it("zh-cn with an English first title triggers exactly one retry", async () => {
    const request = "把安卓电视的预装应用精简掉，做成苹果风格的桌面启动器";
    const logs: string[] = [];
    let calls = 0;
    const resolution = await resolveFollowupTitle(
      request,
      "Clean up preinstalled apps",
      clampSessionLabel(request),
      "zh-cn",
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
    expect(resolution.locale).toBe("zh-cn");
    expect(resolution.title).toBe("精简预装应用桌面");
    expect(logs.some((line) => line.includes("retrying once"))).toBe(true);
  });

  it("a still-English retry falls back to the truncated title with no third call", async () => {
    const request = "把登录流程改成 PKCE，并补上测试";
    const fallback = clampSessionLabel(request);
    const logs: string[] = [];
    let calls = 0;
    const resolution = await resolveFollowupTitle(
      request,
      "Refactor login flow",
      fallback,
      "zh-cn",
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

  it("zh-cn with a Chinese first title never retries", async () => {
    const request = "把登录流程改成 PKCE，并补上测试";
    const generate = vi.fn(async () => "should not be called");
    const resolution = await resolveFollowupTitle(
      request,
      "登录改用 PKCE",
      clampSessionLabel(request),
      "zh-cn",
      generate,
    );
    expect(generate).not.toHaveBeenCalled();
    expect(resolution.outcome).toBe("accept");
    expect(resolution.retried).toBe(false);
    expect(resolution.attempts).toBe(1);
    expect(resolution.title).toBe("登录改用 PKCE");
  });

  it("en and unknown locales never validate or retry", async () => {
    for (const locale of ["en", "fr", undefined]) {
      const generate = vi.fn(async () => "should not be called");
      const resolution = await resolveFollowupTitle(
        "a request",
        "Completely unrelated title",
        "fallback",
        locale,
        generate,
      );
      expect(generate).not.toHaveBeenCalled();
      expect(resolution.outcome).toBe("accept");
      expect(resolution.attempts).toBe(1);
      expect(resolution.title).toBe("Completely unrelated title");
    }
  });

  it("Japanese kanji-only titles are accepted without a retry", async () => {
    const generate = vi.fn(async () => "should not be called");
    const resolution = await resolveFollowupTitle("新しい機能を追加", "新機能追加", "fallback", "ja", generate);
    expect(generate).not.toHaveBeenCalled();
    expect(resolution.outcome).toBe("accept");
  });

  it("a failed locale check does not prevent a later turn from succeeding", async () => {
    // The resolver is stateless: a fallback in one turn cannot poison the next.
    // panel.ts mirrors this by setting titledSessionIds only after a real
    // write, so the next turn is free to try again.
    const request = "把登录流程改成 PKCE，并补上测试";
    const fallback = clampSessionLabel(request);
    const failed = await resolveFollowupTitle(request, "Refactor login flow", fallback, "zh-cn", async () => "English again");
    expect(failed.outcome).toBe("fallback");

    const generate = vi.fn(async () => "should not be called");
    const nextTurn = await resolveFollowupTitle(request, "登录改用 PKCE", fallback, "zh-cn", generate);
    expect(generate).not.toHaveBeenCalled();
    expect(nextTurn.outcome).toBe("accept");
    expect(nextTurn.title).toBe("登录改用 PKCE");
  });
});