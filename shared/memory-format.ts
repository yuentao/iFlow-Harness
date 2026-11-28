/**
 * Memory text rules shared by the host memory services and the pure curation
 * engine. Zero VSCode / Node dependencies: the webview can load this module
 * too. Consumers keep their existing exported names; the implementations now
 * live here so a rule can only be changed in one place.
 */
/** Heading that holds retired facts (was duplicated in service.ts / memory-curate.ts). */
export const ARCHIVED_MARKER = "## Archived Memories";

/** Fence opener/closer: three or more backticks or tildes. */
export const FENCE_LINE = /^\s*(`{3,}|~{3,})/;

export interface FenceState {
  active: boolean;
  char: string;
  length: number;
}

export function createFenceState(): FenceState {
  return { active: false, char: "", length: 0 };
}

/**
 * Advance fence tracking by one line; returns true when the line is a fence
 * marker (and should itself never be treated as a bullet). A fence closes
 * only on the same character with a marker at least as long as the opener —
 * the rule documented in `memory-curate.ts` and now shared by all parsers.
 */
export function advanceFence(state: FenceState, line: string): boolean {
  const match = FENCE_LINE.exec(line);
  if (!match) return false;
  const marker = match[1] ?? "";
  const char = marker.charAt(0);
  if (!state.active) {
    state.active = true;
    state.char = char;
    state.length = marker.length;
  } else if (char === state.char && marker.length >= state.length) {
    state.active = false;
  }
  return true;
}

/**
 * Normalize for duplicate detection only — never written to disk.
 * Was duplicated verbatim in `src/memory/extract.ts` (normalizeFact) and
 * `shared/memory-curate.ts` (normalizeFactText); both now re-export this one.
 */
export function normalizeFact(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/^[-*]\s+/, "")
    .replace(/\s+/g, " ")
    .replace(/[，。；、,.!?！？;:："'“”‘’()（）【】\[\]]/g, "")
    .trim();
}

/**
 * Append archived facts to the file-end `## Archived Memories` section,
 * creating the heading when absent. CHOICE: preserve every existing byte.
 * `src/memory/service.ts` used to trimEnd/trimStart around the section, which
 * silently reformatted untouched content (trailing blank lines, indentation).
 * The curation engine promises "原有内容逐字保留" and is the stricter of the
 * two implementations, so it is canonical here; only the new bullets and the
 * minimum separating newlines are added.
 */
export function appendArchivedSection(content: string, facts: readonly string[]): string {
  if (facts.length === 0) return content;
  const bullets = facts.map((fact) => `- ${fact}`).join("\n");
  const heading = /^## Archived Memories[ \t]*$/m.exec(content);
  if (!heading) {
    const separator =
      content.length === 0 ? "" : content.endsWith("\n\n") ? "" : content.endsWith("\n") ? "\n" : "\n\n";
    return `${content}${separator}${ARCHIVED_MARKER}\n${bullets}\n`;
  }
  const sectionStart = heading.index + heading[0].length;
  let sectionEnd = content.indexOf("\n## ", sectionStart);
  if (sectionEnd === -1) sectionEnd = content.length;
  const before = content.slice(0, sectionEnd);
  const after = content.slice(sectionEnd);
  const prefix = before.endsWith("\n") ? "" : "\n";
  if (!after) return `${before}${prefix}${bullets}\n`;
  // after starts with "\n## ": bullets followed directly by that newline.
  return `${before}${prefix}${bullets}${after}`;
}
