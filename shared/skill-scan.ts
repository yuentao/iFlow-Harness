/**
 * Skill scanning semantics — the single source of truth shared by the host
 * skill resolver, the asset cards and the WebView `/skill` completion.
 *
 * ZERO dependencies on purpose (no `vscode`, no `node:*`): this module is also
 * reachable from the WebView through `shared/skills.ts`.
 *
 * Wire behavior (probed against the iFlow CLI 0.5.19 bundle):
 *   - SkillScanner walks TWO roots, one level deep:
 *     `~/.iflow/skills/<dir>/SKILL.md` (global) and
 *     `<cwd>/.iflow/skills/<dir>/SKILL.md` (project).
 *   - The skill identity is the frontmatter `name`, NOT the directory name —
 *     and the GLOBAL set wins: a project skill whose name matches a loaded
 *     global one is never loaded (the CLI keeps the global entry).
 *   - A `SKILL.md` without a frontmatter `name` is skipped.
 *
 * Nothing here touches the filesystem; the host services own I/O and call
 * these pure functions for parsing, recognition and visibility decisions.
 */

export type SkillScope = "global" | "project";

export interface SkillRoot {
  scope: SkillScope;
  dir: string;
}

/** A loaded skill as projected for the host panel (frontmatter identity plus
 * the payload the CLI's Skill tool would inject). */
export interface SkillEntry {
  name: string;
  description: string | null;
  scope: SkillScope;
  baseDirectory: string;
  filePath: string;
  content: string;
}

/** Root descriptor table. Add a new skill source here — every consumer
 * (host resolver, asset cards, tests) derives its roots from this one list. */
export const SKILL_ROOTS: ReadonlyArray<{ scope: SkillScope; segments: readonly string[] }> = [
  { scope: "global", segments: ["skills"] },
  { scope: "project", segments: [".iflow", "skills"] },
];

/** Mirror `path.join`'s separator choice without importing `node:path`, so
 * the module stays WebView-safe. Windows homes contain `\`, POSIX ones `/`. */
function separatorOf(value: string): string {
  return value.includes("\\") && !value.includes("/") ? "\\" : "/";
}

function joinPath(base: string, segments: readonly string[]): string {
  const sep = separatorOf(base);
  return [base.replace(/[\\/]+$/, ""), ...segments.map((s) => s.replace(/^[\\/]+|[\\/]+$/g, ""))]
    .filter((part) => part !== "")
    .join(sep);
}

/** The two roots the CLI scans, global first (global wins on a name clash). */
export function skillRoots(home: string, cwd: string | null): SkillRoot[] {
  const dirs = new Map<SkillScope, string>();
  for (const root of SKILL_ROOTS) {
    const base = root.scope === "project" ? cwd : home;
    if (!base) continue;
    dirs.set(root.scope, joinPath(base, root.segments));
  }
  return SKILL_ROOTS
    .filter((root) => dirs.has(root.scope))
    .map((root) => ({ scope: root.scope, dir: dirs.get(root.scope)! }));
}

/** A skill file is named exactly `SKILL.md` (case-insensitive, CLI glob). */
export function isSkillFileName(fileName: string): boolean {
  return fileName.toUpperCase() === "SKILL.MD";
}

/** `<root>/<dir>/SKILL.md` — the only file structure the CLI loads. */
export function skillFilePath(rootDir: string, dirName: string): string {
  return joinPath(rootDir, [dirName, "SKILL.md"]);
}

/** Recognise a one-level `<dir>/SKILL.md` from a path relative to a root.
 * Deeper nesting and plain `<dir>/*.md` files are NOT skills. */
export function isSkillRelativePath(relativePath: string): boolean {
  const parts = relativePath.split(/[\\/]/).filter((part) => part !== "" && part !== ".");
  return parts.length === 2 && isSkillFileName(parts[1]!);
}

// ---------------------------------------------------------------------------
// Frontmatter — same boundary rule as shared/asset-gen.ts#frontmatterRange:
// a leading `---`, closed by `---` or `...`; otherwise no frontmatter at all.
// ---------------------------------------------------------------------------

export interface ParsedFrontmatter {
  meta: Record<string, string[]>;
  body: string;
}

function frontmatterRange(lines: string[]): [number, number] | null {
  if (lines[0]?.trim() !== "---") return null;
  for (let i = 1; i < lines.length; i++) {
    const trimmed = lines[i]?.trim() ?? "";
    if (trimmed === "---" || trimmed === "...") return [1, i];
  }
  return null;
}

/**
 * Minimal frontmatter reader. Not a YAML parser: the CLI's zod validation is
 * authoritative and a misread only decorates a card (or yields no skill name,
 * which makes the skill skipped exactly as the CLI skips it). Scalars keep
 * wrapping quotes stripped; `- item` continuations collect under the previous
 * key. Migrated verbatim from `src/assets/service.ts` so both consumers share
 * one boundary implementation.
 */
export function parseFrontmatter(text: string): ParsedFrontmatter {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const range = frontmatterRange(lines);
  if (!range) return { meta: {}, body: text };
  const meta: Record<string, string[]> = {};
  let currentKey: string | null = null;
  for (let i = range[0]; i < range[1]; i++) {
    const line = lines[i] ?? "";
    const listItem = /^\s+-\s+(.*\S)\s*$/.exec(line);
    if (listItem && currentKey !== null) {
      meta[currentKey]?.push(listItem[1]!.trim());
      continue;
    }
    const match = /^([A-Za-z_][\w-]*)\s*:\s*(.*)$/.exec(line);
    if (!match) continue;
    currentKey = match[1]!;
    const raw = match[2]!.trim();
    const quoted = /^["'](.*)["']$/.exec(raw);
    meta[currentKey] = raw === "" ? [] : [quoted ? quoted[1]! : raw];
  }
  return { meta, body: lines.slice(range[1] + 1).join("\n") };
}

/** First non-empty scalar among `keys` (order matters). */
export function frontmatterValue(meta: Record<string, string[]>, keys: readonly string[]): string | null {
  for (const key of keys) {
    const values = meta[key];
    if (values && values.length > 0 && values[0]!.trim()) return values[0]!.trim();
  }
  return null;
}

export interface SkillDescriptor {
  /** Frontmatter `name` — the CLI's skill identity (may contain spaces). */
  name: string | null;
  description: string | null;
  /** SKILL.md body after the frontmatter, trimmed. */
  content: string;
  /** The CLI loads a skill only when its frontmatter carries a name. */
  enabled: boolean;
}

/** Parse one SKILL.md's identity without any I/O. */
export function readSkillDescriptor(raw: string): SkillDescriptor {
  const { meta, body } = parseFrontmatter(raw);
  const name = frontmatterValue(meta, ["name", "Name"]);
  return {
    name,
    description: frontmatterValue(meta, ["description"]),
    content: body.trim(),
    enabled: name !== null,
  };
}

// ---------------------------------------------------------------------------
// Visibility — one rule used by BOTH `/skill` resolution and asset cards.
// ---------------------------------------------------------------------------

export type SkillVisibility = "loaded" | "shadowed" | "disabled";

export interface SkillDecision<T> {
  item: T;
  visibility: SkillVisibility;
  /** True only for the copy the CLI actually loads. */
  loaded: boolean;
}

export function skillVisibility(
  scope: SkillScope,
  name: string | null,
  loadedGlobalNames: ReadonlySet<string>,
): SkillVisibility {
  if (!name) return "disabled";
  if (scope === "project" && loadedGlobalNames.has(name)) return "shadowed";
  return "loaded";
}

/**
 * Decide visibility for a batch of discovered skills in load order.
 * Global wins by FRONTmatter name (not directory name); a project copy whose
 * name collides with a loaded global one is `shadowed`; a missing name is
 * `disabled`. Pure — the caller owns I/O and what to do with each decision.
 */
export function withSkillVisibility<T extends { scope: SkillScope; name: string | null }>(
  items: readonly T[],
): Array<SkillDecision<T>> {
  const globalNames = new Set<string>();
  for (const item of items) {
    if (item.scope === "global" && item.name) globalNames.add(item.name);
  }
  return items.map((item) => {
    const visibility = skillVisibility(item.scope, item.name, globalNames);
    return { item, visibility, loaded: visibility === "loaded" };
  });
}

// ---------------------------------------------------------------------------
// `/skill` invocation parsing
// ---------------------------------------------------------------------------

export const SKILL_COMMAND = "skill";

export interface SkillInvocation {
  /** Frontmatter name as reported by the CLI (may contain spaces). */
  name: string;
  /** Everything after the skill name — the user's instruction (may be empty). */
  args: string;
}

/**
 * Parse `/skill <name> [args]`.
 *
 * Three forms, all returning null for a non-invocation:
 *   - `/skill pdf 提取表格` — historical first-token split (args preserved).
 *   - `/skill:pdf forms 提取` — colon form takes everything after `skill:`
 *     trimmed as the NAME. This is the escape hatch for names with spaces
 *     when no registered-name list is available (the host panel uses it).
 *   - `parseSkillInvocation(text, names)` — longest registered frontmatter
 *     name wins, so `pdf forms` is not misread as `pdf` + `forms`.
 *
 * A bare `/skill` (no name) is NOT an invocation — the caller may treat it as
 * plain text.
 */
export function parseSkillInvocation(text: string, knownNames: readonly string[] = []): SkillInvocation | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith("/")) return null;
  const rest = trimmed.slice(1);
  if (rest.toLowerCase().startsWith(`${SKILL_COMMAND}:`)) {
    const name = rest.slice(SKILL_COMMAND.length + 1).trim();
    return name ? { name, args: "" } : null;
  }
  const space = rest.indexOf(" ");
  const head = space === -1 ? rest : rest.slice(0, space);
  if (head.toLowerCase() !== SKILL_COMMAND) return null;
  const tail = space === -1 ? "" : rest.slice(space + 1).trim();
  if (!tail) return null;

  let matched: string | null = null;
  for (const candidate of knownNames) {
    const name = candidate.trim();
    if (!name) continue;
    if (tail !== name && !tail.startsWith(`${name} `)) continue;
    if (matched === null || name.length > matched.length) matched = name;
  }
  if (matched !== null) {
    return { name: matched, args: tail.slice(matched.length).trim() };
  }

  const tailSpace = tail.indexOf(" ");
  const name = tailSpace === -1 ? tail : tail.slice(0, tailSpace);
  const args = tailSpace === -1 ? "" : tail.slice(tailSpace + 1).trim();
  return name ? { name, args } : null;
}
