import type { Dirent } from "node:fs";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { readIfExists } from "../memory/files.js";
import {
  readSkillDescriptor,
  skillFilePath,
  withSkillVisibility,
} from "../../shared/skill-scan.js";
import type { SkillEntry, SkillRoot } from "../../shared/skill-scan.js";

export { skillRoots } from "../../shared/skill-scan.js";
export type { SkillEntry, SkillRoot } from "../../shared/skill-scan.js";

/**
 * Host-side skill lookup (CLI 0.5.19 contract, probed in the bundle):
 *
 *   - The CLI's SkillScanner walks TWO roots, one level deep:
 *     `~/.iflow/skills/<dir>/SKILL.md` (global) and
 *     `<cwd>/.iflow/skills/<dir>/SKILL.md` (project). A skill without a
 *     frontmatter `name` is skipped.
 *   - The skill's NAME is the frontmatter `name` — NOT the directory name —
 *     and the GLOBAL set wins: a project skill whose name matches a loaded
 *     global one is never loaded (the CLI keeps the global entry).
 *   - The Skill tool injects `buildUserMessageContent`: the skill's BASE
 *     DIRECTORY (the `<dir>` holding SKILL.md) plus the body after the
 *     frontmatter.
 *
 * Scanning/parsing/visibility semantics are single-sourced in
 * `shared/skill-scan.ts`; this module only does the filesystem I/O and
 * projects the pure decisions into `SkillEntry` values for the panel.
 */

/** All skills under the given roots; a global skill shadows a project one of
 * the same frontmatter name (the CLI never loads the project copy). */
export async function scanSkills(roots: readonly SkillRoot[]): Promise<SkillEntry[]> {
  const discovered: Array<SkillEntry & { frontmatterName: string | null }> = [];
  for (const root of roots) {
    let entries: Dirent[];
    try {
      entries = await readdir(root.dir, { withFileTypes: true });
    } catch {
      continue; // root missing (ENOENT) — the CLI treats it as "no skills"
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const baseDirectory = path.join(root.dir, entry.name);
      const filePath = skillFilePath(root.dir, entry.name);
      const raw = await readIfExists(filePath);
      if (raw === null) continue;
      const descriptor = readSkillDescriptor(raw);
      discovered.push({
        name: descriptor.name ?? "",
        frontmatterName: descriptor.name,
        description: descriptor.description,
        scope: root.scope,
        baseDirectory,
        filePath,
        content: descriptor.content,
      });
    }
  }
  return withSkillVisibility(discovered)
    .filter((decision) => decision.loaded)
    .map((decision) => ({
      name: decision.item.frontmatterName!,
      description: decision.item.description,
      scope: decision.item.scope,
      baseDirectory: decision.item.baseDirectory,
      filePath: decision.item.filePath,
      content: decision.item.content,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Resolve ONE skill by frontmatter name (exact match, like the CLI's
 * `getSkill`). Names containing spaces arrive intact from the colon form of
 * `parseSkillInvocation` (`/skill:pdf forms`). */
export async function resolveSkill(
  roots: readonly SkillRoot[],
  name: string,
): Promise<SkillEntry | null> {
  const skills = await scanSkills(roots);
  return skills.find((skill) => skill.name === name) ?? null;
}