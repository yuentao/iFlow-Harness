import { describe, it, expect } from "vitest";
import {
  CONTEXT_CHAR_LIMITS,
  truncateChars,
  formatContextSection,
  assembleContextSections,
  FOLDER_LISTING_MAX,
  normalizeFolderRel,
  buildFolderListing,
  formatDiagnosticsReport,
  formatGitStatus,
  buildGitReport,
  extractHtmlText,
  extractMetaFallback,
  decodeResponseText,
  isHttpUrl,
  type DiagnosticLineUi,
} from "../shared/context-source.js";
import type { ContextRefUi } from "../shared/messages.js";

function ctx(kind: ContextRefUi["kind"], label: string, content: string): ContextRefUi {
  return { id: `c-${label}`, kind, label, detail: "", content };
}

/**
 * M2 P0-4 context assembly discipline. The prompt prefix must never start
 * with "/" (CLI slash-command gate) and sections keep composer card order.
 */
describe("context-source assembly (P0-4)", () => {
  it("truncateChars caps and annotates; short text passes through", () => {
    expect(truncateChars("hello", 100)).toBe("hello");
    const long = "x".repeat(50);
    const out = truncateChars(long, 20);
    expect(out.startsWith("x".repeat(20))).toBe(true);
    expect(out).toContain("… (truncated, 50 characters total)");
  });

  it("formatContextSection fences a body containing ``` without escape", () => {
    const body = "code\n```\ninner\n```";
    const section = formatContextSection(ctx("code", "a.ts", body), "关于 `a.ts:1-2`：");
    // fence must be longer than the longest backtick run in the body
    expect(section).toContain("````text");
    expect(section.startsWith("关于 `a.ts:1-2`：\n\n````text\n")).toBe(true);
    expect(section.endsWith("````")).toBe(true);
  });

  it("assembleContextSections keeps card order, skips empty cards, joins with blank line", () => {
    const out = assembleContextSections(
      [ctx("git", "git", "STATUS"), ctx("problems", "p", "   "), ctx("url", "https://x.dev", "TEXT")],
      (c) => `[${c.label}]`,
    );
    expect(out).toBe("[git]\n\n```text\nSTATUS\n```\n\n[https://x.dev]\n\n```text\nTEXT\n```");
    // never slash-leading: the composed prefix starts with the first title
    expect(out.startsWith("/")).toBe(false);
  });

  it("assembleContextSections of nothing is empty (sendPrompt skips the prefix)", () => {
    expect(assembleContextSections([], () => "x")).toBe("");
  });

  it("per-kind limits are the roadmap values", () => {
    expect(CONTEXT_CHAR_LIMITS).toMatchObject({ folder: 16_000, git: 32_000, url: 64_000 });
  });
});

describe("folder listing (P0-4 @/)", () => {
  it("normalizeFolderRel strips ./, trailing slash, backslashes", () => {
    expect(normalizeFolderRel("./src/")).toBe("src");
    expect(normalizeFolderRel("src\\components")).toBe("src/components");
    expect(normalizeFolderRel("/")).toBe("");
    expect(normalizeFolderRel("  ")).toBe("");
  });

  it("多仓库协作：根别名前缀原样保留（多根工作区的 @ 提及带别名）", () => {
    expect(normalizeFolderRel("repo-b/src/")).toBe("repo-b/src");
    expect(normalizeFolderRel("./repo-b//src")).toBe("repo-b/src");
    expect(normalizeFolderRel("repo-b")).toBe("repo-b");
  });

  it("多仓库协作：别名根下的目录列表按段匹配", () => {
    const rels = [
      "src/App.tsx",
      "repo-b/src/b.ts",
      "repo-b/src/deep/c.ts",
      "repo-b/package.json",
    ];
    expect(buildFolderListing(rels, "repo-b").split("\n")).toEqual([
      "- src/",
      "- package.json",
    ]);
    expect(buildFolderListing(rels, "repo-b/src").split("\n")).toEqual([
      "- deep/",
      "- b.ts",
    ]);
    // 根层视角：cwd 首段与别名根并列出现（目录优先，再按字母序）
    expect(buildFolderListing(rels, "").split("\n")).toEqual(["- repo-b/", "- src/"]);
  });

  it("lists direct children only: dirs (trailing /) first, hidden entries dropped", () => {
    const rels = [
      "src/App.tsx",
      "src/components/Button.tsx",
      "src/components/Deep/x.tsx",
      "src/.hidden/file.ts",
      "src/styles.css",
      "README.md", // outside the folder
    ];
    const body = buildFolderListing(rels, "src");
    expect(body.split("\n")).toEqual(["- components/", "- App.tsx", "- styles.css"]);
  });

  it("caps at FOLDER_LISTING_MAX with a notice", () => {
    const rels = Array.from({ length: FOLDER_LISTING_MAX + 5 }, (_, i) => `d/f${String(i).padStart(4, "0")}`);
    const body = buildFolderListing(rels, "d");
    expect(body.split("\n").filter((l) => l.startsWith("- "))).toHaveLength(FOLDER_LISTING_MAX);
    expect(body).toContain(`… (${FOLDER_LISTING_MAX + 5} entries total, showing the first ${FOLDER_LISTING_MAX})`);
  });
});

describe("problems / git / url formatters (P0-4)", () => {
  it("diagnostics group by path, one header per file", () => {
    const rows: DiagnosticLineUi[] = [
      { path: "a.ts", line: 3, severityLabel: "错误", message: "boom" },
      { path: "a.ts", line: 9, severityLabel: "警告", message: "meh" },
      { path: "b.ts", line: 1, severityLabel: "错误", message: "other" },
    ];
    expect(formatDiagnosticsReport(rows)).toBe(
      ["a.ts:", "  [错误] L3: boom", "  [警告] L9: meh", "b.ts:", "  [错误] L1: other"].join("\n"),
    );
  });

  it("clean porcelain status maps to the clean-workspace note", () => {
    expect(formatGitStatus("")).toBe("(working tree clean, no uncommitted changes)");
    expect(formatGitStatus(" M src/a.ts\n?? new.ts\r\n")).toBe("   M src/a.ts\n  ?? new.ts");
  });

  it("git report composes status + diff + truncation marker", () => {
    const report = buildGitReport(" M a.ts", "diff --git a/a.ts b/a.ts\n@@ -1 +1 @@\n", true);
    expect(report).toContain("Status (git status --porcelain):");
    expect(report).toContain("  M a.ts");
    expect(report).toContain("Changes (git diff, untracked file bodies not included):");
    expect(report).toContain("diff --git a/a.ts");
    expect(report).toContain("… (diff exceeds the limit, truncated)");
    // diff-only-clean case: no diff section
    expect(buildGitReport("", "", false)).not.toContain("Changes (git diff");
  });

  it("html extraction drops script/style, decodes entities, keeps text lines", () => {
    const html = `<html><head><title>t</title></head><body><h1>Title</h1><script>evil()</script><style>b{}</style><p>Hello &amp; welcome</p><p>Line&nbsp;2</p></body></html>`;
    const text = extractHtmlText(html);
    expect(text).toBe("Title\nHello & welcome\nLine 2");
    expect(text).not.toContain("evil");
  });

  // SPA regression (2026-10-10, probed on www.pandorastudio.cn): body is an
  // empty mount point, tag-stripping yields "" — the card used to render
  // blank and assembleContextSections silently dropped it at send time.
  it("SPA body falls back to title + description meta", () => {
    const html = `<html><head><title>上海潘哆呐科技 | Pandona Studio</title>` +
      `<meta name="description" content="专注网站建设、SAAS平台 &amp; AI应用" />` +
      `</head><body><div id="app"></div><noscript>需启用 JS</noscript></body></html>`;
    expect(extractHtmlText(html)).toBe("Title: 上海潘哆呐科技 | Pandona Studio\nDescription: 专注网站建设、SAAS平台 & AI应用");
  });

  it("SPA fallback uses og:description when name=description absent", () => {
    const html = `<html><head><meta property="og:description" content="OG 描述" /></head><body><div id="app"></div></body></html>`;
    expect(extractHtmlText(html)).toBe("Description: OG 描述");
  });

  it("SPA with no title/description extracts to empty (host replies error)", () => {
    const html = `<html><head></head><body><div id="app"></div></body></html>`;
    expect(extractHtmlText(html)).toBe("");
    expect(extractMetaFallback(html)).toBe("");
  });

  it("metaContent matches either attribute order and decodes entities", () => {
    const html = `<head><title>A &amp; B</title><meta content="先 content 后 name" name="description" /></head><body></body>`;
    expect(extractMetaFallback(html)).toBe("Title: A & B\nDescription: 先 content 后 name");
  });

  it("decodeResponseText honors charset, normalizes GBK, falls back on junk", () => {
    const bytes = new Uint8Array([0xd6, 0xd0, 0xce, 0xc4]); // "中文" in GBK/GB18030
    expect(decodeResponseText(bytes, "text/html; charset=GBK")).toBe("中文");
    expect(decodeResponseText(bytes, 'text/html; charset="gb2312"')).toBe("中文");
    // utf-8 bytes under an unknown/unsupported charset label fall back to utf-8
    const utf8 = new TextEncoder().encode("héllo");
    expect(decodeResponseText(utf8, "text/plain; charset=not-a-real-charset")).toBe("héllo");
    // no charset header at all → utf-8
    expect(decodeResponseText(utf8, "text/html")).toBe("héllo");
  });

  it("isHttpUrl allows only http/https", () => {
    expect(isHttpUrl("https://example.com/x")).toBe(true);
    expect(isHttpUrl("http://localhost:3000")).toBe(true);
    expect(isHttpUrl("file:///c:/secret")).toBe(false);
    expect(isHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpUrl("not a url")).toBe(false);
  });
});

describe("HTML 正文抽取增强", () => {
  it("解码十进制与十六进制数字实体", () => {
    const html = `<body><p>A &#x4E2D; B &#20013; C &#39; D &amp; E</p></body>`;
    expect(extractHtmlText(html)).toBe("A 中 B 中 C ' D & E");
  });

  it("未知/越界数字实体原样保留", () => {
    expect(extractHtmlText("<body><p>&#x110000; ok</p></body>")).toBe("&#x110000; ok");
  });

  it("表格单元格与表头各自成行", () => {
    const html = `<table><tr><td>价格 1</td><td>价格 2</td></tr><tr><th>模型</th><th>上下文</th></tr></table>`;
    expect(extractHtmlText(html).split("\n")).toEqual(["价格 1", "价格 2", "模型", "上下文"]);
  });

  it("<pre> 内部换行保留且与相邻内容分行", () => {
    const html = `<body><p>before</p><pre>line one\nline two</pre><p>after</p></body>`;
    expect(extractHtmlText(html).split("\n")).toEqual(["before", "line one", "line two", "after"]);
  });
});
