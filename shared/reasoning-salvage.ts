/**
 * Salvage a model answer when the provider writes it into a reasoning field
 * and leaves `content` empty. Pure string utilities only: no VSCode, no Node,
 * no runtime dependencies (safe in both host and webview bundles).
 */

type BalancedSpan = { start: number; end: number };

/**
 * A complete thinking block: `<thinking>/<reasoning>/<think>/<thought>` or
 * `[thinking]/[reasoning]/[think]/[thought]`, case-insensitive. The delimiter
 * and tag are captured so the closer must match the opener (`\1\/\2\3`).
 */
const COMPLETE_THINK_BLOCK = /(<|\[)(thinking|reasoning|think|thought)(>|\])[\s\S]*?\1\/\2\3/gi;

/** An opener that never found a matching closer; everything from here is dropped. */
const THINK_OPENER = /(?:<|\[)(?:thinking|reasoning|think|thought)(?:>|\])/i;

/** A ```json ... ``` fence (case-insensitive, optional whitespace/newline). */
const JSON_FENCE = /```[ \t]*json[ \t]*\r?\n?([\s\S]*?)```/gi;

/**
 * Remove thinking blocks, then normalize leading/trailing whitespace.
 * Unclosed blocks are dropped through the end of the text on purpose: better
 * to lose trailing content than to leak reasoning into the answer.
 */
export function stripThinkingBlocks(text: string): string {
  const withoutComplete = text.replace(COMPLETE_THINK_BLOCK, "");
  const opener = THINK_OPENER.exec(withoutComplete);
  const kept = opener ? withoutComplete.slice(0, opener.index) : withoutComplete;
  return kept.trim();
}

/**
 * Advance a string-aware scanner by one character. Returns true when the
 * character was consumed as part of a string.
 */
function consumeStringChar(ch: string, state: { inString: boolean; escaped: boolean }): boolean {
  if (state.inString) {
    if (state.escaped) state.escaped = false;
    else if (ch === "\\") state.escaped = true;
    else if (ch === '"') state.inString = false;
    return true;
  }
  if (ch === '"') {
    state.inString = true;
    return true;
  }
  return false;
}

/** Last top-level, fully balanced `{...}` object (braces inside strings ignored). */
function lastBalancedObject(text: string): string | null {
  const state = { inString: false, escaped: false };
  let depth = 0;
  let start = -1;
  let last: BalancedSpan | null = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (consumeStringChar(ch, state)) continue;
    if (ch === "{") {
      if (depth === 0) start = i;
      depth++;
    } else if (ch === "}" && depth > 0) {
      depth--;
      if (depth === 0 && start >= 0) {
        last = { start, end: i + 1 };
        start = -1;
      }
    }
  }
  return last ? text.slice(last.start, last.end) : null;
}

/** Last top-level balanced `{...}` or `[...]` container, string-aware. */
function lastBalancedContainer(text: string): string | null {
  const state = { inString: false, escaped: false };
  const stack: string[] = [];
  let start = -1;
  let last: BalancedSpan | null = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (consumeStringChar(ch, state)) continue;
    if (ch === "{" || ch === "[") {
      if (stack.length === 0) start = i;
      stack.push(ch);
    } else if (ch === "}" || ch === "]") {
      const expected = ch === "}" ? "{" : "[";
      if (stack.length > 0 && stack[stack.length - 1] === expected) {
        stack.pop();
        if (stack.length === 0 && start >= 0) {
          last = { start, end: i + 1 };
          start = -1;
        }
      }
    }
  }
  return last ? text.slice(last.start, last.end) : null;
}

/**
 * Extract a JSON candidate without any speculative repair: no missing braces
 * or quotes are added. Prefers the last balanced ```json fence, otherwise the
 * last complete top-level object. Returns null when nothing is balanced.
 */
export function extractJsonCandidate(text: string): string | null {
  const fences = Array.from(text.matchAll(JSON_FENCE));
  for (let i = fences.length - 1; i >= 0; i--) {
    const content = fences[i]?.[1];
    if (content === undefined) continue;
    const candidate = lastBalancedContainer(content);
    if (candidate !== null) return candidate;
  }
  return lastBalancedObject(text);
}

/** Prefer a surviving `content`; when it is empty, salvage JSON from reasoning. */
export function normalizeModelOutput(
  content: string,
  reasoning: string | null | undefined,
): { text: string; source: "content" | "reasoning" | "none" } {
  const strippedContent = stripThinkingBlocks(content);
  if (strippedContent !== "") return { text: strippedContent, source: "content" };

  if (reasoning != null) {
    const candidate = extractJsonCandidate(stripThinkingBlocks(reasoning));
    if (candidate !== null && candidate !== "") return { text: candidate, source: "reasoning" };
  }
  return { text: "", source: "none" };
}
