import { describe, expect, it } from "vitest";
import { digObject, digObjectDetailed } from "../shared/json-extract.js";

/**
 * JSON robustness for internal-LLM replies. A truncated or malformed reply
 * used to void an ENTIRE enrichment batch (the repeated `invalid-json` in the
 * wild). These cases pin every repair shape `digObjectDetailed` must salvage.
 */
describe("json-extract repairs malformed LLM envelopes", () => {
  it("repairs a reply truncated mid-string (the primary invalid-json cause)", () => {
    const truncated = '{"upsertCards":[{"path":"modules/src/a.ts.md","content":"## Responsi';
    const result = digObjectDetailed(truncated);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.repairs).toContain("truncation-closed");
    expect(result.value.upsertCards).toEqual([
      { path: "modules/src/a.ts.md", content: "## Responsi" },
    ]);
    expect(digObject(truncated)).toEqual(result.value);
  });

  it("repairs a reply truncated on an open value (dangling colon)", () => {
    const result = digObjectDetailed('{"a":1,"b":');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.repairs).toContain("truncation-closed");
    expect(result.value).toEqual({ a: 1, b: null });
  });

  it("strips a Markdown ```json fence", () => {
    const result = digObjectDetailed('```json\n{"a":{"b":[1,2]},"c":3}\n```');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.repairs).toContain("fence-stripped");
    expect(result.value).toEqual({ a: { b: [1, 2] }, c: 3 });
  });

  it("trims prose before and after a balanced object", () => {
    const result = digObjectDetailed('Sure, here is the JSON:\n{"ok":true}\nHope this helps!');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.repairs).toContain("prose-trimmed");
    expect(result.value).toEqual({ ok: true });
  });

  it("removes trailing commas before } and ] (outside strings)", () => {
    const result = digObjectDetailed('{"items":[1,2,],"note":"a, } kept",}');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.repairs).toContain("trailing-comma-removed");
    expect(result.value).toEqual({ items: [1, 2], note: "a, } kept" });
  });

  it("normalizes single-quoted keys and values to double quotes", () => {
    const result = digObjectDetailed("{'a': 1, 'b': 'it\\'s ok'}");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.repairs).toContain("single-quotes-normalized");
    expect(result.value).toEqual({ a: 1, b: "it's ok" });
  });

  it("combines repairs: fenced, single-quoted, trailing comma and truncated", () => {
    const raw = "```json\n{'a': 1, 'b': [2,] \n```";
    const result = digObjectDetailed(raw);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.repairs).toContain("fence-stripped");
    expect(result.repairs).toContain("single-quotes-normalized");
    expect(result.value).toEqual({ a: 1, b: [2] });
  });

  it("ignores braces inside string values when finding the balanced object", () => {
    // Braces inside a quoted card body must not terminate the scan early.
    const raw = 'Here you go: {"content": "uses { and } braces", "n": 2} done';
    const result = digObjectDetailed(raw);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toEqual({ content: "uses { and } braces", n: 2 });
  });

  it("still rejects genuinely unrepairable and non-object replies", () => {
    expect(digObjectDetailed("no json here")).toMatchObject({ ok: false, reason: "no-object" });
    expect(digObjectDetailed("[1,2,3]")).toMatchObject({ ok: false, reason: "no-object" });
    expect(digObjectDetailed('{"a":}')).toMatchObject({ ok: false, reason: "parse-error" });
  });
});
