import { describe, it, expect, afterEach, vi } from "vitest";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

/** Test seam: force createBackup to report failure without touching the disk. */
const ctrl = vi.hoisted(() => ({ failBackup: false }));
vi.mock("../src/memory/backup.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/memory/backup.js")>();
  return {
    ...actual,
    createBackup: (...args: Parameters<typeof actual.createBackup>) => {
      if (ctrl.failBackup) return Promise.resolve({ backupPath: null, id: null, error: "disk full (test)" });
      return actual.createBackup(...args);
    },
  };
});

import { advanceFence, appendArchivedSection, createFenceState, normalizeFact as canonicalNormalizeFact } from "../shared/memory-format.js";
import { normalizeFactText, parseManagedFacts } from "../shared/memory-curate.js";
import { normalizeFact } from "../src/memory/extract.js";
import { MEMORY_MARKER, parseFacts } from "../src/memory/files.js";
import { normalizeBaseUrl, ensureHttpScheme, withPathSuffix } from "../shared/url.js";
import { matchProviderPreset } from "../shared/provider-presets.js";
import { normalizeModelsUrl } from "../src/acp/models-query.js";
import { normalizeCompletionsUrl } from "../src/acp/complete.js";
import { validateCredentials } from "../src/acp/auth.js";
import { redactSecrets as sharedRedact } from "../shared/redact.js";
import { redactSecrets as exportRedact } from "../shared/export.js";
import { redactWireValue } from "../src/panel/wire-log.js";
import { digObject, digObjectDetailed } from "../shared/json-extract.js";
import { isContextOverflowError, isRateLimitError } from "../src/acp/jsonrpc.js";
import { classifyErrorAdvice } from "../shared/error-advice.js";
import { createBackup } from "../src/memory/backup.js";
import { MemoryService, type MemoryServiceOptions } from "../src/memory/service.js";
import type { HostToWebview } from "../shared/messages.js";

const dirs: string[] = [];
function tempDir(prefix: string): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), prefix));
  dirs.push(dir);
  return dir;
}
afterEach(() => {
  ctrl.failBackup = false;
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
});

describe("shared fence parsing (3+ backticks/tildes)", () => {
  it("tracks 3-backtick fences and closes on an equal marker", () => {
    const fence = createFenceState();
    expect(advanceFence(fence, "```js")).toBe(true);
    expect(fence.active).toBe(true);
    expect(advanceFence(fence, "- fake fact")).toBe(false);
    expect(fence.active).toBe(true);
    expect(advanceFence(fence, "```")).toBe(true);
    expect(fence.active).toBe(false);
  });

  it("does not let a short closer end a 4-backtick fence", () => {
    const fence = createFenceState();
    expect(advanceFence(fence, "````js")).toBe(true);
    expect(fence.active).toBe(true);
    // 3-backtick line cannot close a 4-backtick opener.
    expect(advanceFence(fence, "```")).toBe(true);
    expect(fence.active).toBe(true);
    expect(advanceFence(fence, "````")).toBe(true);
    expect(fence.active).toBe(false);
  });

  it("closes a 3-backtick fence with a longer marker", () => {
    const fence = createFenceState();
    expect(advanceFence(fence, "```")).toBe(true);
    expect(advanceFence(fence, "`````")).toBe(true);
    expect(fence.active).toBe(false);
  });

  it("parseFacts skips bullets inside 3- and 4-backtick fences", () => {
    const content = [
      MEMORY_MARKER,
      "- live one",
      "```",
      "- fenced three",
      "```",
      "````",
      "- fenced four",
      "````",
      "~",
      "- live two",
      "",
    ].join("\n");
    expect(parseFacts(content).map((f) => f.text)).toEqual(["live one", "live two"]);
  });

  it("parseManagedFacts uses the same 4-backtick fence rule", () => {
    const content = [MEMORY_MARKER, "- live", "````js", "- fenced", "````", ""].join("\n");
    expect(parseManagedFacts(content).map((f) => f.text)).toEqual(["live"]);
  });
});

describe("normalizeFact single source", () => {
  it("extract.normalizeFact, memory-curate.normalizeFactText and the canonical function agree", () => {
    const samples = [
      "  Use  PNPM! ",
      "- 先给结论，再展开。",
      "（括号）【方括号】",
      "Mixed; Cases: here",
      "  - spaced   out。 ",
    ];
    for (const sample of samples) {
      expect(normalizeFact(sample)).toBe(canonicalNormalizeFact(sample));
      expect(normalizeFactText(sample)).toBe(canonicalNormalizeFact(sample));
    }
    expect(normalizeFact("  Use  PNPM! ")).toBe("use pnpm");
    expect(normalizeFact("- 先给结论，再展开。")).toBe("先给结论再展开");
  });
});

describe("URL normalization table", () => {
  it.each([
    ["  https://Host/V1///  ", "https://Host/V1"],
    ["api.host.com/v1/", "api.host.com/v1"],
    ["", ""],
  ])("normalizeBaseUrl(%j) → %j", (input, expected) => {
    expect(normalizeBaseUrl(input)).toBe(expected);
  });

  it.each([
    ["api.host.com/v1", "https://api.host.com/v1"],
    ["http://localhost:11434/v1/", "http://localhost:11434/v1/"],
    ["HTTPS://Example.COM/v1", "HTTPS://Example.COM/v1"],
  ])("ensureHttpScheme(%j) → %j", (input, expected) => {
    expect(ensureHttpScheme(input)).toBe(expected);
  });

  it.each([
    ["https://x/v1", "/models", "https://x/v1/models"],
    ["https://x/v1/models", "/models", "https://x/v1/models"],
    ["https://x/v1", "/chat/completions", "https://x/v1/chat/completions"],
  ])("withPathSuffix(%j, %j) → %j", (input, suffix, expected) => {
    expect(withPathSuffix(input, suffix)).toBe(expected);
  });

  it("keeps the intentional differences between callers", () => {
    // Direct node:http(s) callers add https and a fixed suffix.
    expect(normalizeModelsUrl(" api.host.com/v1/ ")).toBe("https://api.host.com/v1/models");
    expect(normalizeModelsUrl("https://x/v1/models")).toBe("https://x/v1/models");
    expect(normalizeCompletionsUrl(" api.host.com/v1/ ")).toBe("https://api.host.com/v1/chat/completions");
    // Credential validation only trims: no scheme insertion, no case fold.
    expect(validateCredentials({ baseUrl: "  https://API.host.com/v1/// ", apiKey: "k", modelName: "m" })).toMatchObject({
      ok: true,
      value: { baseUrl: "https://API.host.com/v1" },
    });
    // Scheme-less input is rejected outright — validateCredentials does not invent one.
    expect(validateCredentials({ baseUrl: "api.host.com/v1", apiKey: "k", modelName: "m" }).ok).toBe(false);
    // Preset matching folds case but deliberately does not invent a scheme.
    expect(matchProviderPreset(" HTTPS://OPENROUTER.AI/API/V1/ ")?.id).toBe("openrouter");
    expect(matchProviderPreset("openrouter.ai/api/v1")).toBeNull();
  });
});

describe("secret redaction single source", () => {
  const samples = [
    "key=sk-abcdefghijklmnopqrst value",
    "key=sk-ant-abcdefghijklmnopqrst value",
    "plain text",
  ];
  it.each(samples)("export and wire-log redact identically: %j", (sample) => {
    expect(exportRedact(sample)).toBe(sharedRedact(sample));
  });

  it("masks sk- and sk-ant- keys but leaves short tokens alone", () => {
    expect(sharedRedact("sk-abcdefghijklmnopqrst")).toBe("«redacted»");
    expect(sharedRedact("sk-ant-abcdefghijklmnopqrst")).toBe("«redacted»");
    expect(sharedRedact("sk-short")).toBe("sk-short");
    expect(
      redactWireValue({ apiKey: "sk-ant-abcdefghijklmnopqrst", note: "use sk-abcdefghijklmnopqrst" }),
    ).toEqual({ apiKey: "«redacted»", note: "use «redacted»" });
  });
});

describe("digObject single source", () => {
  it("digs a nested object out of a fenced preamble", () => {
    expect(digObject('```json\n{"a":{"b":[1,2]},"c":3}\n```')).toEqual({ a: { b: [1, 2] }, c: 3 });
    expect(digObjectDetailed('preamble {"ok":true} trailing')).toMatchObject({ ok: true, value: { ok: true } });
  });

  it("tolerates arrays nested inside the object", () => {
    expect(digObject('{"items":[{"id":1},{"id":2}]}')).toEqual({ items: [{ id: 1 }, { id: 2 }] });
  });

  it("returns null / a reason on failure shapes", () => {
    expect(digObject("[1,2,3]")).toBeNull();
    expect(digObjectDetailed("[1,2,3]")).toMatchObject({ ok: false, reason: "no-object" });
    expect(digObject('{"a":}')).toBeNull();
    expect(digObjectDetailed('{"a":}')).toMatchObject({ ok: false, reason: "parse-error" });
    expect(digObject("no json here")).toBeNull();
  });
});

describe("error patterns single source", () => {
  it("host classifier and webview advice see the same overflow/rate-limit phrasings", () => {
    const overflow = "Content length exceed LLM Limit. TraceID: abc";
    expect(isContextOverflowError(new Error(overflow))).toBe(true);
    expect(classifyErrorAdvice(overflow)).toMatchObject({ kind: "overflow" });
    const rate = "触发限流，请稍后再试";
    expect(isRateLimitError(new Error(rate))).toBe(true);
    expect(classifyErrorAdvice(rate)).toMatchObject({ kind: "rateLimit" });
  });
});

describe("archive append preserves bytes", () => {
  it("does not trim untouched trailing whitespace", () => {
    const original = "# Notes\n\n## Other\nbody\n\n\n";
    const next = appendArchivedSection(original, ["retired"]);
    expect(next.startsWith(original)).toBe(true);
    expect(next).toContain("## Archived Memories\n- retired\n");
  });
});

function makeService(home: string, cwd: string) {
  const messages: HostToWebview[] = [];
  const service = new MemoryService({
    home,
    getCwd: () => cwd,
    getWorkspaceRoots: () => [cwd],
    getContextFileName: () => null,
    isAutoCaptureEnabled: () => false,
    getSessionId: () => null,
    scanWorkspace: async () => ({ files: [], truncated: false }),
    readWorkspaceFile: async () => null,
    runKnowledgePrompt: async () => null,
    getModelName: () => "test-model",
    post: (message) => messages.push(message),
    openFile: () => {},
    log: { info: () => {}, warn: () => {} },
  } satisfies MemoryServiceOptions);
  return { service, messages };
}

describe("backup failure fails closed", () => {
  it("rewriteFacts aborts before writing when the backup fails", async () => {
    const home = tempDir("iflow-rules-home-");
    const root = tempDir("iflow-rules-ws-");
    const global = path.join(home, "AGENTS.md");
    const original = `${MEMORY_MARKER}\n- use npm\n`;
    writeFileSync(global, original, "utf8");
    const { service } = makeService(home, root);
    ctrl.failBackup = true;

    await expect(
      service.rewriteFacts(global, [{ from: "use npm", to: "use pnpm" }]),
    ).rejects.toThrow("disk full (test)");
    expect(readFileSync(global, "utf8")).toBe(original);
  });

  it("archiveFacts aborts before writing when the backup fails", async () => {
    const home = tempDir("iflow-rules-home-");
    const root = tempDir("iflow-rules-ws-");
    const global = path.join(home, "AGENTS.md");
    const original = `${MEMORY_MARKER}\n- retire me\n- keep me\n`;
    writeFileSync(global, original, "utf8");
    const { service } = makeService(home, root);
    ctrl.failBackup = true;

    await expect(service.archiveFacts(global, ["retire me"])).rejects.toThrow("disk full (test)");
    expect(readFileSync(global, "utf8")).toBe(original);
  });

  it("restoreFromBackup aborts before writing when the backup fails", async () => {
    const home = tempDir("iflow-rules-home-");
    const root = tempDir("iflow-rules-ws-");
    const global = path.join(home, "AGENTS.md");
    const original = `${MEMORY_MARKER}\n- original fact\n`;
    writeFileSync(global, original, "utf8");
    const backup = await createBackup(home, global, original, new Date("2026-11-01T00:00:00.000Z"));
    expect(backup.backupPath).not.toBeNull();
    const changed = `${MEMORY_MARKER}\n- changed fact\n`;
    writeFileSync(global, changed, "utf8");
    const { service } = makeService(home, root);
    ctrl.failBackup = true;

    await expect(service.restoreFromBackup(backup.backupPath!, global)).rejects.toThrow("disk full (test)");
    expect(readFileSync(global, "utf8")).toBe(changed);
  });
});
