/**
 * JSON-envelope extraction shared by every internal-LLM reply parser.
 * Pure strings, no runtime dependencies (safe in host and webview).
 */
export type DigObjectResult =
  | { ok: true; value: Record<string, unknown> }
  | { ok: false; reason: "no-object" | "parse-error" | "not-object"; body: string; value?: unknown };

/**
 * Dig the outermost JSON object out of a reply (Markdown fences and prose
 * preambles tolerated). `digObject` is the simple boolean form; this detailed
 * form is for callers that must explain WHY a reply was rejected.
 */
export function digObjectDetailed(raw: string): DigObjectResult {
  const text = raw.trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return { ok: false, reason: "no-object", body: "" };
  const body = text.slice(start, end + 1);
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return { ok: false, reason: "parse-error", body };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, reason: "not-object", body, value: parsed };
  }
  return { ok: true, value: parsed as Record<string, unknown> };
}

/** Dig the outermost JSON object out of a reply; null on any failure. */
export function digObject(raw: string): Record<string, unknown> | null {
  const result = digObjectDetailed(raw);
  return result.ok ? result.value : null;
}
