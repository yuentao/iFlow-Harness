/**
 * Custom-command `!{cmd}` pre-exec recognition — shared by the host gate and
 * its tests. ZERO `node:`/`vscode` imports (WebView-safe, same discipline as
 * `shared/skill-scan.ts`).
 *
 * CLI contract (bundle-probed, FileCommandLoader + `$j.create`): a custom
 * command template may embed `!{…}` snippets that the CLI executes with its
 * shell tool BEFORE submitting the expanded prompt (approval-gated in the
 * interactive TUI). The ACP main session has `run_shell_command` globally
 * disabled and no approval channel, so such a command can only end the turn
 * with a low-level "Shell tool is globally disabled" error. The host
 * recognises it up front and refuses with an actionable hint instead.
 *
 * Nothing here touches the filesystem: the host injects `readFile`, so a
 * command name that cannot be resolved stays unblocked (no false positives).
 */

export type CommandScope = "global" | "project";

export interface CommandRoot {
  scope: CommandScope;
  dir: string;
}

/** Mirror `path.join`'s separator choice without importing `node:path`. */
function separatorOf(value: string): string {
  return value.includes("\\") && !value.includes("/") ? "\\" : "/";
}

function joinPath(base: string, segments: readonly string[]): string {
  const sep = separatorOf(base);
  return [base.replace(/[\\/]+$/, ""), ...segments.map((s) => s.replace(/^[\\/]+|[\\/]+$/g, ""))]
    .filter((part) => part !== "")
    .join(sep);
}

/**
 * The two command roots, returned WINNER-FIRST. The CLI's FileCommandLoader
 * reads global `~/.iflow/commands` then project `<cwd>/.iflow/commands`, but
 * `$j.create` copies them into a Map with `set` — the later entry overwrites
 * the earlier one, so a project command shadows a same-named global command.
 */
export function commandRoots(home: string, cwd: string | null): CommandRoot[] {
  const roots: CommandRoot[] = [];
  if (cwd) roots.push({ scope: "project", dir: joinPath(cwd, [".iflow", "commands"]) });
  roots.push({ scope: "global", dir: joinPath(home, ["commands"]) });
  return roots;
}

/** The CLI's exact pre-exec marker regex: `!{…}` with a closing brace. */
const PREEXEC_RE = /!\{[^}]*\}/;

/** True when a command template contains a CLI pre-exec snippet. */
export function hasCommandPreexec(content: string): boolean {
  return PREEXEC_RE.test(content);
}

const SAFE_COMMAND_NAME = /^[A-Za-z0-9][A-Za-z0-9_.:\-+@]*$/;

/**
 * Parse the command name from a slash invocation (`/name args`). Nested
 * commands use ":"-joined segments (FileCommandLoader#parseAndAdaptFile).
 * Returns null for prose, unsafe names (path traversal) and non-commands so
 * the caller never blocks on a guess.
 */
export function parseSlashCommandName(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith("/")) return null;
  const head = trimmed.slice(1).split(/\s/, 1)[0] ?? "";
  if (!SAFE_COMMAND_NAME.test(head)) return null;
  if (head.split(":").some((part) => part === "" || part === "." || part === "..")) return null;
  return head;
}

/** Candidate files for a command name in the given root (`.md` and `.toml`).
 * The CLI's glob does not guarantee which of two same-named files wins, so
 * both are checked by {@link findCommandPreexec}. */
export function commandFileCandidates(name: string, roots: readonly CommandRoot[]): string[] {
  const segments = name.split(":");
  const leaf = segments[segments.length - 1] ?? name;
  const candidates: string[] = [];
  for (const root of roots) {
    for (const ext of [".md", ".toml"]) {
      candidates.push(joinPath(root.dir, [...segments.slice(0, -1), `${leaf}${ext}`]));
    }
  }
  return candidates;
}

export interface CommandPreexecLookup {
  /** Parsed command name, or null when the text is not a slash invocation. */
  name: string | null;
  /** One of the resolved files (from the winning scope), or null. */
  file: string | null;
  /** True only when the resolved template(s) contain a `!{…}` snippet. */
  hasPreexec: boolean;
}

/**
 * Resolve a slash command against the CLI's command roots and check its
 * template for `!{…}`. I/O is injected to keep this pure and testable.
 *
 * Roots are visited winner-first: the first scope with an existing file wins
 * (project shadows global). Within that scope both `.md` and `.toml` are
 * checked and their results OR-ed, because the CLI's glob order between the
 * two extensions is not deterministic. When nothing resolves — or a candidate
 * cannot be read — `hasPreexec` is false: resolution is best-effort and must
 * never block a command whose file we cannot identify.
 */
export async function findCommandPreexec(input: {
  text: string;
  roots: readonly CommandRoot[];
  readFile: (file: string) => Promise<string | null>;
}): Promise<CommandPreexecLookup> {
  const name = parseSlashCommandName(input.text);
  if (name === null) return { name: null, file: null, hasPreexec: false };
  for (const root of input.roots) {
    let resolved = false;
    let hasPreexec = false;
    let file: string | null = null;
    for (const candidate of commandFileCandidates(name, [root])) {
      let content: string | null;
      try {
        content = await input.readFile(candidate);
      } catch {
        continue; // unreadable candidate: keep looking, never block on a guess
      }
      if (content === null) continue;
      resolved = true;
      file ??= candidate;
      if (hasCommandPreexec(content)) hasPreexec = true;
    }
    if (resolved) return { name, file, hasPreexec };
  }
  return { name, file: null, hasPreexec: false };
}