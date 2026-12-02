import { promptKey, renderPrompt } from "../prompts/index.js";
import { digObject } from "./json-extract.js";
import type { MemoryExistingFact } from "./messages.js";
import { sanitizeSuggestions } from "./session-state.js";

/**
 * Title language comes from the configured language setting (a locale), never
 * from guessing the request's script. The old character/word counting
 * mis-classified Chinese requests containing English terms (ADB, PKCE, …) as
 * Latin and produced English titles. A pinned locale puts one explicit
 * language name in the prompt; every other locale keeps the template's
 * generic "follow the user's language" rule.
 */
export type TitleLocale = "zh-cn" | "zh-tw" | "ja" | "ko" | "ru" | "ar" | "en";

/** Locales whose generated title can be verified by its script. `en` and
 * unknown locales intentionally have no post-generation check. */
type VerifiableLocale = Exclude<TitleLocale, "en">;

const TITLE_LANGUAGE_NAMES: Record<TitleLocale, string> = {
  "zh-cn": "Simplified Chinese",
  "zh-tw": "Traditional Chinese",
  ja: "Japanese",
  ko: "Korean",
  ru: "Russian",
  ar: "Arabic",
  en: "English",
};

/** Locales measured in characters rather than words. */
const CJK_LOCALES: ReadonlySet<TitleLocale> = new Set(["zh-cn", "zh-tw", "ja", "ko"]);

/**
 * Normalise a raw locale (the `iflow.language` setting value or VS Code's
 * display language) to one of the pinned locales. Region/script suffixes are
 * accepted so both `zh-CN` (setting) and `zh-cn` (VS Code) resolve the same.
 * Returns null for anything unpinned — the generic rule then applies.
 */
function normalizeTitleLocale(raw: string | undefined): TitleLocale | null {
  const value = (raw ?? "").trim().toLowerCase().replace(/_/g, "-");
  if (!value) return null;
  if (
    value === "zh" ||
    value === "zh-cn" ||
    value === "zh-hans" ||
    value.startsWith("zh-cn-") ||
    value.startsWith("zh-hans-")
  ) {
    return "zh-cn";
  }
  if (
    value === "zh-tw" ||
    value === "zh-hk" ||
    value === "zh-mo" ||
    value === "zh-hant" ||
    value.startsWith("zh-tw-") ||
    value.startsWith("zh-hant-")
  ) {
    return "zh-tw";
  }
  if (value === "ja" || value.startsWith("ja-")) return "ja";
  if (value === "ko" || value.startsWith("ko-")) return "ko";
  if (value === "ru" || value.startsWith("ru-")) return "ru";
  if (value === "ar" || value.startsWith("ar-")) return "ar";
  if (value === "en" || value.startsWith("en-")) return "en";
  return null;
}

/** Script family of one code point, used only for post-generation checks. */
type ScriptTag = "zh" | "ja" | "ko" | "ru" | "ar";

function scriptOfCodePoint(cp: number): ScriptTag | null {
  // Hiragana / Katakana — exclusive to Japanese, outrank bare Han.
  if ((cp >= 0x3040 && cp <= 0x309f) || (cp >= 0x30a0 && cp <= 0x30ff) || (cp >= 0x31f0 && cp <= 0x31ff)) {
    return "ja";
  }
  // Hangul syllables / Jamo / compatibility Jamo.
  if ((cp >= 0xac00 && cp <= 0xd7af) || (cp >= 0x1100 && cp <= 0x11ff) || (cp >= 0x3130 && cp <= 0x318f)) {
    return "ko";
  }
  // Cyrillic.
  if ((cp >= 0x0400 && cp <= 0x052f) || (cp >= 0x2de0 && cp <= 0x2dff) || (cp >= 0xa640 && cp <= 0xa69f)) {
    return "ru";
  }
  // Arabic.
  if (
    (cp >= 0x0600 && cp <= 0x06ff) ||
    (cp >= 0x0750 && cp <= 0x077f) ||
    (cp >= 0x08a0 && cp <= 0x08ff) ||
    (cp >= 0xfb50 && cp <= 0xfdff) ||
    (cp >= 0xfe70 && cp <= 0xfeff)
  ) {
    return "ar";
  }
  // CJK ideographs — shared by Chinese (both variants) and Japanese kanji.
  if (
    (cp >= 0x3400 && cp <= 0x4dbf) ||
    (cp >= 0x4e00 && cp <= 0x9fff) ||
    (cp >= 0xf900 && cp <= 0xfaff) ||
    (cp >= 0x20000 && cp <= 0x2ffff)
  ) {
    return "zh";
  }
  return null;
}

/**
 * Deterministic check: does the generated title carry the script the pinned
 * locale asks for? `zh-cn`/`zh-tw` share the Han block and Japanese accepts
 * kanji-only titles, so both are satisfied by a Han character.
 */
function titleHasScript(title: string, locale: VerifiableLocale): boolean {
  const expected: ScriptTag = locale === "zh-cn" || locale === "zh-tw" ? "zh" : locale;
  for (const ch of title) {
    const script = scriptOfCodePoint(ch.codePointAt(0) ?? 0);
    if (script === expected) return true;
    if (expected === "ja" && script === "zh") return true;
  }
  return false;
}

/**
 * Turn-end conveniences (AI title / next-step prediction / memory extraction)
 * used to be three separate internal prompts — one gateway call each, so a
 * single turn could burn three model calls regardless of how many features
 * were enabled. They are now ONE request: the enabled tasks are assembled
 * into a single prompt and the reply is one JSON envelope.
 */
export type FollowupTaskKind = "title" | "nextSteps" | "memory";

export interface FollowupTitleInput {
  /** The first user request, already `@`-neutralised and length-capped. */
  request: string;
  /** Raw locale from the language setting / VS Code display language. */
  locale?: string;
}

export interface FollowupNextStepsInput {
  user: string;
  assistant: string;
  toolTitles: readonly string[];
}

export interface FollowupMemoryInput {
  /** Transcript excerpt as `User: … / Assistant: …` lines. */
  conversation: string;
  existingFacts: readonly string[];
  /** Scope-aware entries with stable `[id]` locators used by update candidates.
   * When absent, ids are generated positionally from existingFacts. */
  existingMemory?: readonly MemoryExistingFact[];
}

export interface FollowupInput {
  title?: FollowupTitleInput;
  nextSteps?: FollowupNextStepsInput;
  memory?: FollowupMemoryInput;
}

export interface FollowupResult {
  title: string | null;
  nextSteps: string[];
  /** Whole reply forwarded to `parseCandidates` when the memory task ran. */
  memoryRaw: string | null;
}

/** Options that alter how the merged follow-up prompt is assembled. */
export interface FollowupPromptOptions {
  /**
   * One-retry mode: front-load a hard language instruction ("do NOT use
   * English") so the model cannot fall back to the English prompt shell.
   */
  retryLocale?: TitleLocale;
}

/**
 * One prompt covering exactly the enabled tasks. The wording lives in
 * `prompts/followup.md` (shell), the per-task templates and the key specs in
 * `prompts/followup-keys.md`; only the enabled-task list and the data are
 * assembled here. The discipline is inherited from the internal-prompt rules
 * (pitfall #26): declare it a pure text task so thinking models do not drift
 * into "should I read a file first" loops, and demand a bare JSON envelope so
 * every part stays parseable.
 */
export function buildFollowupPrompt(input: FollowupInput, options: FollowupPromptOptions = {}): string {
  const kinds = (Object.keys(input) as FollowupTaskKind[]).filter((kind) => input[kind] !== undefined);
  const sections: string[] = [];
  const title = input.title;
  if (title) {
    const locale = normalizeTitleLocale(title.locale);
    const languageInstruction = locale ? `Write the title in ${TITLE_LANGUAGE_NAMES[locale]}.` : "";
    const lengthConstraint = locale && CJK_LOCALES.has(locale) ? "of 8 to 20 characters" : "of 6 to 10 words";
    const retry = options.retryLocale;
    const retryInstruction = retry
      ? `CRITICAL — OUTPUT LANGUAGE: ${TITLE_LANGUAGE_NAMES[retry]} ONLY. Do NOT use English. The user's request is in ${TITLE_LANGUAGE_NAMES[retry]}, so the title MUST be written in ${TITLE_LANGUAGE_NAMES[retry]}. An English title will be rejected. Write the title in the same language as the user's request.`
      : "";
    sections.push(
      renderPrompt("followup-title", {
        request: title.request,
        languageInstruction,
        lengthConstraint,
        retryInstruction,
      }),
    );
  }
  const nextSteps = input.nextSteps;
  if (nextSteps) {
    const tools = nextSteps.toolTitles.length > 0 ? `Tool calls this turn: ${nextSteps.toolTitles.join(", ")}` : "";
    sections.push(
      renderPrompt("followup-next-steps", {
        user: nextSteps.user,
        assistant: nextSteps.assistant || "(none)",
        tools,
      }),
    );
  }
  const memory = input.memory;
  if (memory) {
    const entries: readonly MemoryExistingFact[] =
      memory.existingMemory && memory.existingMemory.length > 0
        ? memory.existingMemory
        : memory.existingFacts.map((fact, index) => ({
            id: `M${index + 1}`,
            scope: "global" as const,
            text: fact,
            path: "",
          }));
    const existing = entries
      .map((fact) => ({ ...fact, text: fact.text.trim() }))
      .filter((fact) => fact.text.length > 2)
      .slice(0, 60)
      .map((fact) => `[${fact.id}] (${fact.scope}) ${fact.text}`)
      .join("\n");
    sections.push(
      renderPrompt("followup-memory", {
        existing: existing || "(none)",
        conversation: memory.conversation || "(none)",
      }),
    );
  }
  return renderPrompt("followup", {
    keys: kinds.map((kind) => promptKey("followup-keys", kind)).join("\n"),
    sections: sections.join("\n\n"),
  });
}

/** Build the one-retry prompt: the language requirement is its FIRST line. */
export function buildTitleRetryPrompt(request: string, locale: TitleLocale): string {
  return buildFollowupPrompt({ title: { request } }, { retryLocale: locale });
}

export type TitleLanguageOutcome = "accept" | "retry-accepted" | "fallback";

export interface FollowupTitleResolution {
  /** Title to apply; `fallbackTitle` when both attempts fail. */
  title: string;
  /** Locale pinned from the language setting, or null when unpinned. */
  locale: TitleLocale | null;
  /** Model title attempts actually made (1 normally, 2 after a retry). */
  attempts: number;
  retried: boolean;
  outcome: TitleLanguageOutcome;
}

/**
 * Resolve the final title with AT MOST ONE locale-corrected retry. Pure
 * orchestration so it is testable without VSCode: the caller supplies the
 * single retry gateway call and the mechanical first-message truncation.
 * `en` and unknown locales make zero extra calls (no verifiable script).
 */
export async function resolveFollowupTitle(
  request: string,
  firstTitle: string,
  fallbackTitle: string,
  locale: string | undefined,
  generateRetry: (prompt: string) => Promise<string | null>,
  log?: (message: string) => void,
): Promise<FollowupTitleResolution> {
  const pinned = normalizeTitleLocale(locale);
  if (!pinned || pinned === "en" || titleHasScript(firstTitle, pinned)) {
    return { title: firstTitle, locale: pinned, attempts: 1, retried: false, outcome: "accept" };
  }
  log?.(`title language: locale ${pinned} expects ${TITLE_LANGUAGE_NAMES[pinned]}; retrying once`);
  const retryTitle = (await generateRetry(buildTitleRetryPrompt(request, pinned)))?.trim() || null;
  if (retryTitle && titleHasScript(retryTitle, pinned)) {
    log?.(`title language: retry produced a ${TITLE_LANGUAGE_NAMES[pinned]} title`);
    return { title: retryTitle, locale: pinned, attempts: 2, retried: true, outcome: "retry-accepted" };
  }
  log?.(
    `title language: retry still lacks ${TITLE_LANGUAGE_NAMES[pinned]} script; falling back to the message-truncated label (no third model call)`,
  );
  return { title: fallbackTitle, locale: pinned, attempts: 2, retried: true, outcome: "fallback" };
}

/** Balanced-bracket dig for one array key (used when the envelope parse failed).
 * Brackets inside JSON string values are ignored, and backslash escapes
 * (`\"`, `\\`, ...) are honoured, so a `]`/`[` in a suggestion text cannot end
 * the array early and drop the whole list. */
function digArray(raw: string, key: string): readonly unknown[] | null {
  const at = raw.indexOf(`"${key}"`);
  if (at < 0) return null;
  const open = raw.indexOf("[", at);
  if (open < 0) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = open; i < raw.length; i++) {
    const ch = raw[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "[") depth += 1;
    else if (ch === "]") {
      depth -= 1;
      if (depth === 0) {
        try {
          const parsed: unknown = JSON.parse(raw.slice(open, i + 1));
          return Array.isArray(parsed) ? parsed : null;
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

/** Scan one string value out of a malformed envelope: locate `"key"`, then the
 * quoted value, honouring backslash escapes. Null when it is not a string. */
function digString(raw: string, key: string): string | null {
  const at = raw.indexOf(`"${key}"`);
  if (at < 0) return null;
  const colon = raw.indexOf(":", at + key.length + 2);
  if (colon < 0) return null;
  const open = raw.indexOf('"', colon + 1);
  if (open < 0) return null;
  let end = open + 1;
  while (end < raw.length) {
    const ch = raw[end];
    if (ch === "\\") {
      end += 2;
      continue;
    }
    if (ch === '"') break;
    end += 1;
  }
  if (end >= raw.length || raw[end] !== '"') return null;
  try {
    return JSON.parse(raw.slice(open, end + 1)) as string;
  } catch {
    return null;
  }
}

function firstLine(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const line = value.split("\n")[0]?.trim() ?? "";
  return line || null;
}

/**
 * Split one envelope back into the requested parts. Every miss degrades to
 * `null`/`[]` — the host never fabricates a title, a chip or a memory fact.
 * `memoryRaw` keeps the whole reply so `parseCandidates` can apply its own
 * strict JSON + dedupe + confidence rules unchanged.
 */
export function parseFollowupResponse(
  raw: string,
  requested: readonly FollowupTaskKind[],
  maxSuggestions = 3,
): FollowupResult {
  const text = raw.trim();
  const envelope = digObject(text);
  const wants = (kind: FollowupTaskKind): boolean => requested.includes(kind);
  const fromEnvelope = envelope?.nextSteps;
  const values: readonly unknown[] = Array.isArray(fromEnvelope)
    ? (fromEnvelope as readonly unknown[])
    : digArray(text, "nextSteps") ?? [];
  return {
    title: wants("title") ? firstLine(envelope?.title ?? digString(text, "title")) : null,
    nextSteps: wants("nextSteps") ? sanitizeSuggestions(values, maxSuggestions) : [],
    memoryRaw: wants("memory") ? text : null,
  };
}