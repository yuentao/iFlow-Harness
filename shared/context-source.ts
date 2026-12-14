/**
 * M2 P0-4 — @mention context sources (pure, unit-testable).
 *
 * The Extension Host reads the actual sources (workspace files, diagnostics,
 * git, HTTP) and funnels every result through the helpers here: truncation,
 * formatting and the final prompt assembly. Zero VSCode dependency so the
 * assembly discipline (order, truncation, normalizeUserPromptText
 * compatibility — roadmap P0-4 test requirement) is pinned by unit tests.
 *
 * Assembly discipline (same as the old single code-context card): every card
 * becomes a titled fenced section; the composed prefix NEVER starts with "/"
 * (it starts with the section title), so the CLI's slash-command gate cannot
 * misfire on it. Sections ride RAW (no "/"-escape — that belongs to the typed
 * text only, see toAgentPromptText's docstring).
 */

import type { ContextRefUi } from "./messages.js";

/** Per-kind content caps (characters) — roadmap P0-4 limits. */
export const CONTEXT_CHAR_LIMITS = {
  /** Right-click selection: bounded by the editor, keep generous. */
  code: 64_000,
  /** Folder listing: path lines only (no file bodies). */
  folder: 16_000,
  /** Diagnostics report. */
  problems: 16_000,
  /** git status + diff. */
  git: 32_000,
  /** Fetched URL text. */
  url: 64_000,
  /** Recent integrated-terminal commands + output. */
  terminal: 32_000,
} as const;

/** Hard-cap a string, appending a truncation marker the model can see. */
export function truncateChars(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max)}\n… (truncated, ${text.length} characters total)`;
}

/** Fence chosen so a body containing ``` still cannot break out. */
function fenceFor(body: string): string {
  let ticks = 3;
  const runs = body.match(/`+/g) ?? [];
  for (const run of runs) ticks = Math.max(ticks, run.length + 1);
  return "`".repeat(Math.min(ticks, 8));
}

/** One context card → titled fenced section (host l10n supplies the title). */
export function formatContextSection(ctx: ContextRefUi, title: string): string {
  const body = truncateChars(ctx.content, CONTEXT_CHAR_LIMITS[ctx.kind] ?? 32_000);
  const fence = fenceFor(body);
  return [title, "", `${fence}text`, body, fence].join("\n");
}

/**
 * Assemble all context cards into the prompt prefix, in card order (composer
 * left → right). Empty list → empty string. Joined by blank lines; the typed
 * text is appended by the caller.
 */
export function assembleContextSections(
  contexts: readonly ContextRefUi[],
  titleFor: (ctx: ContextRefUi) => string,
): string {
  return contexts
    .filter((c) => c.content.trim() !== "")
    .map((c) => formatContextSection(c, titleFor(c)))
    .join("\n\n");
}

// --- @folder ---------------------------------------------------------------

/** Roadmap P0-4: the folder listing caps at this many direct children. */
export const FOLDER_LISTING_MAX = 200;

/** Normalize a workspace-relative folder path: forward slashes, no leading
 * "./", no trailing slash, no empty segments. Root is "".
 *
 * 多仓库协作：根别名前缀（`repo-b/src`）只是普通路径段，原样保留 —— 非 cwd
 * 根的 @ 提及一律带别名前缀，归一化不能把它剥掉（剥掉会让目录列表落到错误
 * 的根上）。单根工作区没有别名，行为与之前一致。 */
export function normalizeFolderRel(query: string): string {
  return query
    .trim()
    .replace(/\\/g, "/")
    .split("/")
    .filter((segment) => segment !== "" && segment !== ".")
    .join("/");
}

/**
 * Direct children of `folderRel` from a workspace-relative file list (the
 * @-mention cache). Folders are reported with a trailing "/" (files without).
 * Hidden dot-entries and the usual heavy dirs are dropped; the listing caps
 * at FOLDER_LISTING_MAX with a truncation notice. Returns null-path results
 * as a plain text body ready for ContextRefUi.content.
 */
export function buildFolderListing(rels: readonly string[], folderRel: string): string {
  const folder = normalizeFolderRel(folderRel);
  const prefix = folder === "" ? "" : `${folder}/`;
  const children = new Map<string, boolean>(); // name → isDir
  for (const rel of rels) {
    if (!rel.startsWith(prefix)) continue;
    const rest = rel.slice(prefix.length);
    if (!rest) continue;
    const slash = rest.indexOf("/");
    if (slash < 0) {
      children.set(rest, false);
    } else {
      const dir = rest.slice(0, slash);
      if (dir.startsWith(".")) continue;
      children.set(`${dir}/`, true);
    }
  }
  const names = [...children.keys()]
    .filter((n) => !n.startsWith("."))
    .sort((a, b) => {
      // directories first, then case-insensitive alphabetical
      const da = a.endsWith("/") ? 0 : 1;
      const db = b.endsWith("/") ? 0 : 1;
      return da - db || a.localeCompare(b);
    });
  const capped = names.slice(0, FOLDER_LISTING_MAX);
  const lines = capped.map((n) => `- ${n}`);
  if (names.length > capped.length) {
    lines.push(`… (${names.length} entries total, showing the first ${FOLDER_LISTING_MAX})`);
  }
  return lines.join("\n");
}

// --- @problems -------------------------------------------------------------

export interface DiagnosticLineUi {
  path: string;
  line: number;
  severityLabel: string;
  message: string;
}

/** Format grouped diagnostics into the card body. Callers pass entries
 * pre-sorted (severity, then path); this only renders and caps. */
export function formatDiagnosticsReport(entries: readonly DiagnosticLineUi[]): string {
  const lines: string[] = [];
  let lastPath: string | null = null;
  for (const e of entries) {
    if (e.path !== lastPath) {
      lines.push(`${e.path}:`);
      lastPath = e.path;
    }
    lines.push(`  [${e.severityLabel}] L${e.line}: ${e.message}`);
  }
  return lines.join("\n");
}

// --- @terminal ---------------------------------------------------------------

/** One recorded integrated-terminal command (shape shared with the host's
 * TerminalRecorder records — structural typing, no vscode dependency here). */
export interface TerminalCommandEntryUi {
  commandLine: string;
  /** Working directory when shell integration reported one. */
  cwd: string | null;
  /** Tail-kept output (the recorder caps per record; `droppedChars` counts
   * the evicted head). */
  output: string;
  droppedChars: number;
  /** Null while running or when the shell didn't report one. */
  exitCode: number | null;
  /** True while the process still runs (dev-server style long commands —
   * the recorder consumes output incrementally, so `output` keeps growing). */
  running: boolean;
}

/**
 * Compose the @terminal card body from recent command records (chronological
 * order, oldest first). Each entry renders as `$ command` + a status/cwd meta
 * line + the (tail of the) output. Pure so the report discipline is pinned by
 * unit tests; the host caps the entry count before calling.
 */
export function buildTerminalReport(entries: readonly TerminalCommandEntryUi[]): string {
  const sections: string[] = [];
  for (const e of entries) {
    const meta: string[] = [];
    if (e.cwd) meta.push(e.cwd);
    meta.push(e.running ? "still running" : e.exitCode === null ? "finished" : `exit code ${e.exitCode}`);
    const lines = [`$ ${e.commandLine}`, `(${meta.join(" · ")})`];
    if (e.droppedChars > 0) lines.push(`… (earlier output truncated, ${e.droppedChars} characters dropped)`);
    const body = e.output.trimEnd();
    lines.push(body === "" ? "(no output)" : body);
    sections.push(lines.join("\n"));
  }
  return sections.join("\n\n---\n\n");
}

// --- @git ------------------------------------------------------------------

/**
 * `git status --porcelain` → human lines. Keeps the XY status codes (the
 * model reads them well) and groups nothing — order is git's.
 */
export function formatGitStatus(porcelain: string): string {
  const lines = porcelain
    .split("\n")
    .map((l) => l.replace(/\r$/, ""))
    .filter((l) => l.trim() !== "");
  if (lines.length === 0) return "(working tree clean, no uncommitted changes)";
  return lines.map((l) => `  ${l}`).join("\n");
}

/** Compose the @git card body from status + diff outputs (either may be ""). */
export function buildGitReport(statusPorcelain: string, diff: string, truncated: boolean): string {
  const parts: string[] = ["Status (git status --porcelain):", formatGitStatus(statusPorcelain)];
  if (diff.trim() !== "") {
    parts.push("", "Changes (git diff, untracked file bodies not included):", diff.trimEnd());
  }
  if (truncated) parts.push("", "… (diff exceeds the limit, truncated)");
  return parts.join("\n");
}

// --- @url ------------------------------------------------------------------

/**
 * Crude HTML → text: drop script/style/head blocks, strip tags, decode the
 * handful of entities that actually show up, collapse blank lines. Not a
 * parser — a context-injection extractor (roadmap P0-4 "HTML 粗提取").
 *
 * SPA fallback (2026-10-10, probed on www.pandorastudio.cn): single-page
 * apps ship an empty `<div id="app">` body — every visible word lives in
 * JS-rendered DOM, so tag-stripping yields "" and the card silently loses
 * its content (and assembleContextSections then drops the section). For
 * those pages the head meta IS the only static text, so an empty body
 * falls back to title + description/og:description.
 */
export function extractHtmlText(html: string): string {
  const body = stripHtmlBody(html);
  return body === "" ? extractMetaFallback(html) : body;
}

/** Internal marker for a newline inside `<pre>`; survives the whitespace
 * collapse below (it is not a whitespace character) and is restored later. */
const PRE_NEWLINE = "\u0000";

/** Tag-strip + entity-decode the document body (head/script removed first). */
function stripHtmlBody(html: string): string {
  let text = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|noscript|svg|head)[\s\S]*?<\/\1>/gi, "")
    // `<pre>` keeps its internal line breaks; table cells/headers get their
    // own line so a pricing table doesn't collapse into one run-on line.
    .replace(/<pre\b[^>]*>([\s\S]*?)<\/pre>/gi, (_match, inner: string) => `\n${inner.replace(/\r?\n/g, PRE_NEWLINE)}\n`)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article|pre|td|th)>/gi, "\n")
    .replace(/<[^>]+>/g, "");
  text = decodeHtmlEntities(text);
  return text
    .split("\n")
    .flatMap((line) => line.split(PRE_NEWLINE))
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l !== "")
    .join("\n");
}

const NAMED_ENTITIES: Record<string, string> = {
  nbsp: " ",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  "#39": "'",
};

/** Decode named + numeric (decimal/hex) HTML entities used by real pages. */
function decodeHtmlEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    const known = NAMED_ENTITIES[entity.toLowerCase()];
    if (known !== undefined) return known;
    const decimal = /^#(\d+)$/.exec(entity);
    const hex = /^#x([0-9a-f]+)$/i.exec(entity);
    const code = decimal ? Number.parseInt(decimal[1]!, 10) : hex ? Number.parseInt(hex[1]!, 16) : NaN;
    if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return match;
    try {
      return String.fromCodePoint(code);
    } catch {
      return match;
    }
  });
}

/** `<meta name|property="value" content="…">` in either attribute order. */
function metaContent(html: string, attr: string, value: string): string {
  for (const tag of html.match(/<meta\s[^>]*>/gi) ?? []) {
    if (!new RegExp(`${attr}\\s*=\\s*["']${value}["']`, "i").test(tag)) continue;
    const content = /content\s*=\s*["']([\s\S]*?)["']/i.exec(tag);
    const valueText = content?.[1]?.trim();
    if (valueText) return decodeHtmlEntities(valueText);
  }
  return "";
}

/** Last-resort context for pages with no static body (SPAs): the document
 * title plus its description / og:description meta. "" when nothing usable. */
export function extractMetaFallback(html: string): string {
  const lines: string[] = [];
  const title = decodeHtmlEntities(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "").replace(/\s+/g, " ").trim();
  const description =
    metaContent(html, "name", "description") || metaContent(html, "property", "og:description");
  if (title !== "") lines.push(`Title: ${title}`);
  if (description !== "") lines.push(`Description: ${description}`);
  return lines.join("\n");
}

/** Only http/https may be fetched (same discipline as openExternal). */
export function isHttpUrl(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Decode a fetched body per its Content-Type charset (panel's fetchUrlText
 * used to hardcode utf8 — GBK/GB2312 Chinese pages came back mojibake).
 * GB2312/GBK normalize to gb18030 (its superset, supported by Node's
 * full-icu TextDecoder); an unknown/unsupported label falls back to utf-8.
 */
export function decodeResponseText(bytes: Uint8Array, contentType: string): string {
  const label = /charset\s*=\s*"?([\w-]+)"?/i.exec(contentType)?.[1]?.toLowerCase() ?? "";
  const encoding = label === "gb2312" || label === "gbk" ? "gb18030" : label || "utf-8";
  try {
    return new TextDecoder(encoding).decode(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}
