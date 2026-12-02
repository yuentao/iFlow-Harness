/**
 * JSON-envelope extraction shared by every internal-LLM reply parser.
 * Pure strings, no runtime dependencies (safe in host and webview).
 *
 * The enrichment prompts ask the model for a single bare JSON object, but a
 * real gateway occasionally returns a fenced block, a prose preamble, a
 * single-quoted object, a trailing comma, or — most damaging — a response
 * truncated mid-string when the model hits its output-token ceiling. A
 * truncated envelope used to be an unconditional `invalid-json` that threw
 * away EVERY card in the batch. This module repairs those shapes so a batch
 * is salvaged instead of lost; each repair is reported in `repairs` for
 * observability (see `digObjectDetailed`).
 */

/** Repairs applied to a reply, in the order they were attempted. Purely
 * diagnostic — callers may log them but must not depend on the exact list. */
export type JsonRepair =
  | "fence-stripped"
  | "prose-trimmed"
  | "single-quotes-normalized"
  | "trailing-comma-removed"
  | "truncation-closed";

export type DigObjectResult =
  | { ok: true; value: Record<string, unknown>; repairs: JsonRepair[] }
  | {
      ok: false;
      reason: "no-object" | "parse-error" | "not-object";
      body: string;
      value?: unknown;
      repairs: JsonRepair[];
    };

/**
 * Dig the outermost JSON object out of a reply, repairing the common
 * malformed shapes a fresh LLM produces. `digObject` is the simple boolean
 * form; this detailed form is for callers that must explain WHY a reply was
 * rejected and WHAT was repaired.
 *
 * Repair order (each successful parse short-circuits):
 *  1. strip one leading/trailing Markdown fence;
 *  2. scan for the first BALANCED `{…}` (string-aware), trimming prose around
 *     it — a naive first-`{`/last-`}` slice spans two objects and prose;
 *  3. normalise single-quoted string delimiters to double quotes;
 *  4. drop trailing commas before `}` / `]` (outside strings);
 *  5. when the object was cut off mid-stream, close the open string and every
 *     open brace/bracket so the surviving prefix still parses.
 */
export function digObjectDetailed(raw: string): DigObjectResult {
  const repairs: JsonRepair[] = [];
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, reason: "no-object", body: "", repairs };

  const fenced = stripFences(trimmed);
  let text = fenced.text;
  if (fenced.stripped) repairs.push("fence-stripped");

  const scan = scanBalancedObject(text);
  if (!scan) return { ok: false, reason: "no-object", body: "", repairs };

  let body = text.slice(scan.start, scan.end + 1);
  if (scan.start > 0 || scan.end < text.length - 1) repairs.push("prose-trimmed");

  let attempt = tryParseObject(body);
  if (attempt.ok) return { ok: true, value: attempt.value, repairs };

  const quoted = normalizeSingleQuotes(body);
  if (quoted !== body) {
    body = quoted;
    repairs.push("single-quotes-normalized");
    attempt = tryParseObject(body);
    if (attempt.ok) return { ok: true, value: attempt.value, repairs };
  }

  const commas = removeTrailingCommas(body);
  if (commas.changed) {
    body = commas.text;
    repairs.push("trailing-comma-removed");
    attempt = tryParseObject(body);
    if (attempt.ok) return { ok: true, value: attempt.value, repairs };
  }

  if (scan.truncated) {
    body = closeTruncation(body);
    repairs.push("truncation-closed");
    attempt = tryParseObject(body);
    if (attempt.ok) return { ok: true, value: attempt.value, repairs };
  }

  if (attempt.notObject) return { ok: false, reason: "not-object", body, value: attempt.value, repairs };
  return { ok: false, reason: "parse-error", body, repairs };
}

/** Dig the outermost JSON object out of a reply; null on any failure. */
export function digObject(raw: string): Record<string, unknown> | null {
  const result = digObjectDetailed(raw);
  return result.ok ? result.value : null;
}

type ParseAttempt =
  | { ok: true; value: Record<string, unknown>; notObject: false }
  | { ok: false; value?: unknown; notObject: boolean };

function tryParseObject(body: string): ParseAttempt {
  try {
    const value: unknown = JSON.parse(body);
    if (value && typeof value === "object" && !Array.isArray(value)) {
      return { ok: true, value: value as Record<string, unknown>, notObject: false };
    }
    return { ok: false, value, notObject: true };
  } catch {
    return { ok: false, notObject: false };
  }
}

/** Strip a single Markdown code fence. Handles an optional language tag
 * (`json`, `JSON`) and does not depend on the fence being the entire reply. */
function stripFences(text: string): { text: string; stripped: boolean } {
  if (!text.startsWith("```")) return { text, stripped: false };
  const firstNl = text.indexOf("\n");
  let body = firstNl >= 0 ? text.slice(firstNl + 1) : text.slice(3);
  body = body.replace(/\r?\n```[ \t]*$/, "").trim();
  return { text: body, stripped: true };
}

interface ObjectScan {
  /** Index of the opening `{`. */
  start: number;
  /** Inclusive index of the matching `}` (or the last char when truncated). */
  end: number;
  /** True when no matching close was found (reply cut off mid-stream). */
  truncated: boolean;
}

/**
 * Locate the first balanced `{…}` in `text`, ignoring braces inside strings
 * (double- or single-quoted, with backslash escapes). A naive
 * `indexOf('{')`/`lastIndexOf('}')` slice — the old implementation — spans
 * two objects or a prose `{` and is a frequent source of `invalid-json`.
 */
function scanBalancedObject(text: string): ObjectScan | null {
  const start = text.indexOf("{");
  if (start < 0) return null;
  const stack: string[] = [];
  let quote: '"' | "'" | null = null;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i]!;
    if (quote) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === "{" || ch === "[") {
      stack.push(ch);
      continue;
    }
    if (ch === "}" || ch === "]") {
      stack.pop();
      if (stack.length === 0) return { start, end: i, truncated: false };
    }
  }
  return { start, end: text.length - 1, truncated: true };
}

/** Convert single-quoted string delimiters to double quotes while copying
 * double-quoted strings verbatim. Escaped `\'` becomes `'`, and a raw `"` inside
 * a single-quoted string is escaped. No-op when the fragment has no `'`. */
function normalizeSingleQuotes(fragment: string): string {
  if (!fragment.includes("'")) return fragment;
  let out = "";
  let i = 0;
  while (i < fragment.length) {
    const ch = fragment[i]!;
    if (ch === '"') {
      out += ch;
      i++;
      while (i < fragment.length) {
        const c = fragment[i]!;
        out += c;
        i++;
        if (c === "\\" && i < fragment.length) {
          out += fragment[i]!;
          i++;
        } else if (c === '"') {
          break;
        }
      }
      continue;
    }
    if (ch === "'") {
      out += '"';
      i++;
      while (i < fragment.length) {
        const c = fragment[i]!;
        if (c === "\\" && i < fragment.length) {
          const next = fragment[i + 1]!;
          if (next === "'") {
            out += "'";
            i += 2;
            continue;
          }
          out += c + next;
          i += 2;
          continue;
        }
        if (c === "'") {
          out += '"';
          i++;
          break;
        }
        if (c === '"') out += '\\"';
        else out += c;
        i++;
      }
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

/** Remove commas immediately preceding a closing `}` / `]`, outside strings. */
function removeTrailingCommas(fragment: string): { text: string; changed: boolean } {
  let out = "";
  let i = 0;
  let inString = false;
  let escaped = false;
  while (i < fragment.length) {
    const ch = fragment[i]!;
    if (inString) {
      out += ch;
      i++;
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      i++;
      continue;
    }
    if (ch === ",") {
      let j = i + 1;
      while (j < fragment.length && /\s/.test(fragment[j]!)) j++;
      if (j < fragment.length && (fragment[j] === "}" || fragment[j] === "]")) {
        i++;
        continue;
      }
    }
    out += ch;
    i++;
  }
  return { text: out, changed: out.length !== fragment.length };
}

/**
 * Close a truncated object: terminate an open string, fill a dangling `:` with
 * `null`, drop a trailing comma, then append the missing closing brackets.
 * This is what turns a mid-stream cut into a parseable prefix so the cards
 * that DID stream survive (each incomplete card is then independently
 * rejected by the FRAS validator and falls back to its static skeleton).
 */
function closeTruncation(fragment: string): string {
  const stack: string[] = [];
  let inString = false;
  let escaped = false;
  for (const ch of fragment) {
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{" || ch === "[") stack.push(ch);
    else if (ch === "}" || ch === "]") stack.pop();
  }
  let out = fragment;
  if (inString) out += '"';
  out = out.replace(/,\s*$/, "");
  if (/:\s*$/.test(out)) out = out.replace(/:\s*$/, ":null");
  while (stack.length > 0) {
    const open = stack.pop()!;
    out += open === "{" ? "}" : "]";
  }
  return out;
}