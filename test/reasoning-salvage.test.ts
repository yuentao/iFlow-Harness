import { describe, it, expect } from "vitest";
import {
  extractJsonCandidate,
  normalizeModelOutput,
  stripThinkingBlocks,
} from "../shared/reasoning-salvage.js";

describe("stripThinkingBlocks", () => {
  it("removes a paired <thinking> block and keeps the surrounding content", () => {
    expect(stripThinkingBlocks("before<thinking>secret</thinking>after")).toBe("beforeafter");
  });

  it("removes paired <reasoning>, [thinking] and [reasoning] blocks", () => {
    expect(stripThinkingBlocks("A<reasoning>x</reasoning>B")).toBe("AB");
    expect(stripThinkingBlocks("A[thinking]x[/thinking]B")).toBe("AB");
    expect(stripThinkingBlocks("A[reasoning]x[/reasoning]B")).toBe("AB");
  });

  it("is case-insensitive for both opener and closer", () => {
    expect(stripThinkingBlocks("<THINKING>x</ThInKiNg>kept")).toBe("kept");
    expect(stripThinkingBlocks("[ReAsOnInG]x[/REASONING]kept")).toBe("kept");
  });

  it("drops an unclosed block from the marker to the end of the text", () => {
    expect(stripThinkingBlocks("answer<thinking>leaked thoughts")).toBe("answer");
    expect(stripThinkingBlocks("answer[reasoning]leaked thoughts")).toBe("answer");
  });

  it("drops everything after an unclosed marker even if a complete block follows", () => {
    expect(stripThinkingBlocks("a<thinking>leak b<reasoning>done</reasoning>c")).toBe("a");
  });

  it("removes multiple mixed blocks while preserving interleaved content", () => {
    const input =
      "A<thinking>1</thinking>B<reasoning>2</reasoning>C[thinking]3[/thinking]D[reasoning]4[/reasoning]E";
    expect(stripThinkingBlocks(input)).toBe("ABCDE");
  });

  it("normalizes leading and trailing whitespace after stripping", () => {
    expect(stripThinkingBlocks("  \r\n  hello <thinking>x</thinking> world \t\n ")).toBe(
      "hello  world",
    );
  });

  it("does not strip a bare closing tag with no opener", () => {
    expect(stripThinkingBlocks("text</thinking>more")).toBe("text</thinking>more");
  });

  it("preserves CRLF and UTF-8 Chinese text outside the blocks", () => {
    const input = "前言\r\n<thinking>\r\n内部思考\r\n</thinking>\r\n正文中文\r\n";
    expect(stripThinkingBlocks(input)).toBe("前言\r\n\r\n正文中文");
  });

  it("returns trimmed text unchanged when there are no blocks", () => {
    expect(stripThinkingBlocks("  plain text  ")).toBe("plain text");
    expect(stripThinkingBlocks("   ")).toBe("");
  });
});

describe("extractJsonCandidate", () => {
  it("extracts the content of a ```json fence", () => {
    const input = '前言\n```json\n{"answer":"你好"}\n```\n后记';
    expect(extractJsonCandidate(input)).toBe('{"answer":"你好"}');
  });

  it("prefers the last balanced fence when several are present", () => {
    const input = '```json\n{"a":1}\n```\n```json\n{"b":2}\n```';
    expect(extractJsonCandidate(input)).toBe('{"b":2}');
  });

  it("skips an unbalanced last fence and falls back to the earlier balanced one", () => {
    const input = '```json\n{"a":1}\n```\n```json\n{"b":2\n```';
    expect(extractJsonCandidate(input)).toBe('{"a":1}');
  });

  it("extracts a bare object embedded in prose", () => {
    expect(extractJsonCandidate('结果是 {"ok":true} 结束')).toBe('{"ok":true}');
  });

  it("ignores braces inside strings and escaped quotes", () => {
    const raw = String.raw`{"text":"他说 \"{括号}\" 结束","n":1}`;
    expect(extractJsonCandidate(raw)).toBe(raw);
  });

  it("returns the last complete object when several objects exist", () => {
    expect(extractJsonCandidate('{"a":1} {"b":2} {"c":3')).toBe('{"b":2}');
  });

  it("returns null for an unbalanced or half-written object", () => {
    expect(extractJsonCandidate('{"a":1')).toBeNull();
    expect(extractJsonCandidate('prefix {"a": {"b": 1} suffix')).toBeNull();
  });

  it("returns null for empty or whitespace-only input", () => {
    expect(extractJsonCandidate("")).toBeNull();
    expect(extractJsonCandidate("  \r\n\t ")).toBeNull();
  });

  it("keeps pretty-printed JSON with newlines intact", () => {
    const pretty = '{\n  "城市": "北京",\n  "计数": 2\n}';
    expect(extractJsonCandidate(pretty)).toBe(pretty);
  });

  it("does not break on CRLF or UTF-8 Chinese characters", () => {
    const crlf = '{\r\n  "中文": "值",\r\n  "嵌套": {"键": "}"}\r\n}';
    expect(extractJsonCandidate(crlf)).toBe(crlf);
  });

  it("does not repair a truncated string or missing brace", () => {
    expect(extractJsonCandidate('{"a":"unterminated')).toBeNull();
    expect(extractJsonCandidate('{"a": "quote \\" still open')).toBeNull();
  });
});

describe("normalizeModelOutput", () => {
  it("keeps the content source and drops thinking blocks inside it", () => {
    expect(
      normalizeModelOutput('正文<thinking>内部</thinking>继续', '<reasoning>{"x":1}</reasoning>'),
    ).toEqual({ text: "正文继续", source: "content" });
  });

  it("salvages a fenced JSON candidate from reasoning when content is empty", () => {
    expect(normalizeModelOutput("", '思考中\n```json\n{"answer":42}\n```')).toEqual({
      text: '{"answer":42}',
      source: "reasoning",
    });
  });

  it("falls back to reasoning when content strips to empty", () => {
    expect(normalizeModelOutput("<thinking>全是思考</thinking>", '{"answer":42}')).toEqual({
      text: '{"answer":42}',
      source: "reasoning",
    });
  });

  it("strips thinking blocks inside reasoning before extracting JSON", () => {
    expect(normalizeModelOutput("", '<THINKING>想想</THINKING>{"ok":true}')).toEqual({
      text: '{"ok":true}',
      source: "reasoning",
    });
  });

  it("returns none when both content and reasoning are empty", () => {
    expect(normalizeModelOutput("", null)).toEqual({ text: "", source: "none" });
    expect(normalizeModelOutput("   ", undefined)).toEqual({ text: "", source: "none" });
  });

  it("returns none when reasoning has no JSON candidate", () => {
    expect(normalizeModelOutput("", "只是一段思考，没有 JSON")).toEqual({
      text: "",
      source: "none",
    });
  });

  it("keeps Chinese and CRLF content intact on the content path", () => {
    expect(normalizeModelOutput("\r\n 中文正文一\r\n中文正文二 \r\n", null)).toEqual({
      text: "中文正文一\r\n中文正文二",
      source: "content",
    });
  });
});
