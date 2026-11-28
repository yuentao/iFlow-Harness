import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Narrow regression guard for the markdown code-copy button only: its
 * aria-label / textContent assignments must never carry a CJK literal and
 * must be routed through the webview t() dictionary. Deliberately scoped to
 * these two assignment shapes in Markdown.tsx — a repo-wide CJK scan would
 * drown in unrelated legitimate strings.
 */
const root = path.resolve(import.meta.dirname, "..");
const markdown = readFileSync(
  path.join(root, "webview", "src", "components", "Markdown.tsx"),
  "utf8",
);

describe("markdown code-copy labels go through webview i18n", () => {
  it("aria-label and textContent assignments carry no CJK string literal", () => {
    const hardcoded =
      markdown.match(
        /(?:setAttribute\(\s*["']aria-label["']\s*,\s*|textContent\s*=\s*)["'][^"'\n]*[\u3400-\u9fff][^"'\n]*["']/g,
      ) ?? [];
    expect(hardcoded).toEqual([]);
  });

  it("every copy-button label is looked up via t()", () => {
    expect(markdown).toMatch(
      /setAttribute\(\s*["']aria-label["']\s*,\s*t\(["']复制代码["']\)\s*\)/,
    );
    expect(markdown).toMatch(/textContent\s*=\s*t\(["']复制["']\)/);
    expect(markdown).toMatch(/textContent\s*=\s*t\(["']已复制["']\)/);
    expect(markdown).toMatch(/textContent\s*=\s*t\(["']失败["']\)/);
  });
});
