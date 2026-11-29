/**
 * Skill invocation syntax shared by the host and the WebView.
 *
 * Wire behavior (probed against the iFlow CLI 0.5.19 bundle):
 *   - `session/new` reports `_meta.availableSkills` — `[{name, description,
 *     scope}]` from the CLI's SkillScanner (global `~/.iflow/skills` scanned
 *     first, project `<cwd>/.iflow/skills` second, GLOBAL WINS on a name
 *     clash — the project copy is not loaded).
 *   - The `Skill` tool itself is MODEL-invoked: the CLI asks for a
 *     confirmation before launching it (`shouldConfirmExecute`), which in ACP
 *     mode arrives as `session/request_permission` and is DENIED by the
 *     default approval policy. Asking the model to "call the Skill tool"
 *     therefore cannot be relied upon to actually run a skill.
 *
 * So the panel resolves a skill itself and injects the very payload the CLI's
 * Skill tool would have produced (`buildUserMessageContent`: the skill's base
 * directory + its body), plus the user's own instruction. That makes
 * `/skill <name>` a DETERMINISTIC trigger instead of a request the model may
 * ignore.
 *
 * Invocation parsing, frontmatter and scan/visibility semantics live in
 * `shared/skill-scan.ts` (the single source of truth) and are re-exported
 * here so existing host/WebView imports keep working.
 */

export { SKILL_COMMAND, parseSkillInvocation } from "./skill-scan.js";
export type { SkillInvocation } from "./skill-scan.js";

/**
 * The text the agent receives for a skill invocation.
 *
 * Mirrors the CLI's Skill tool payload (`buildUserMessageContent`): the base
 * directory first (so the agent can read the skill's scripts/references
 * relative to it), then the skill body, then the user's instruction. The
 * skill body is passed through verbatim — the host transports it, it never
 * rewrites or summarises it.
 *
 * The base directory is the MAIN workspace's absolute path. It locates only
 * files bundled with the skill; a path inside the project (a relative path in
 * the skill body that means a project file) must be resolved against the
 * current working directory. When the turn is delegated to an independent
 * worktree, the current working directory is that worktree's root, NOT this
 * base directory — otherwise the agent would read/write the main workspace
 * copy instead of the worktree copy.
 */
export function buildSkillPrompt(input: {
  baseDirectory: string;
  content: string;
  args: string;
}): string {
  const parts = [
    `Base directory for this skill:\n${input.baseDirectory}\nNote: this base directory locates files bundled with the skill only; resolve project files relative to the current working directory instead. When this task is delegated to an independent worktree, the current working directory is the worktree root, not this base directory.`,
    input.content.trim(),
    input.args,
  ].filter((part) => part.trim() !== "");
  return parts.join("\n\n");
}
