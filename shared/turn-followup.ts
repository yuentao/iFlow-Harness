import { promptKey, renderPrompt } from "../prompts/index.js";
import { digObject } from "./json-extract.js";
import { sanitizeSuggestions } from "./session-state.js";

/**
 * Language buckets detected from the user's own wording so the title prompt
 * can pin an EXPLICIT output language instead of relying on the model to
 * infer it from an all-English prompt shell. `latin` covers every Latin-script
 * language (English, French, German, Spanish, ...) and is deliberately NOT
 * mapped to a concrete name: forcing English on a French / German / Spanish
 * user is wrong. For `latin` only the template's generic "follow the user's
 * language" rule applies.
 */
export type TitleLanguageTag = "zh" | "ja" | "ko" | "ru" | "ar" | "latin";

/** The buckets a concrete language name can be pinned (and verified) for. */
export type ExplicitTitleLanguage = Exclude<TitleLanguageTag, "latin">;

const TITLE_LANGUAGE_NAMES: Record<ExplicitTitleLanguage, string> = {
  zh: "Simplified Chinese",
  ja: "Japanese",
  ko: "Korean",
  ru: "Russian",
  ar: "Arabic",
};

/** Code and bare placeholders carry no natural language to anchor on. */
function looksLikeCode(text: string): boolean {
  const t = text.trim();
  if (!t) return true;
  if (t.startsWith("```") || /^\{\{[\w.]+\}\}$/.test(t)) return true;
  if (/=>|<\/?[A-Za-z][^>]*>|#include|console\.\w+\s*\(/.test(t)) return true;
  const symbols = (t.match(/[{}()[\];=<>+\-*/\\|&%#@$`~^]/g) ?? []).length;
  const letters = (t.match(/[A-Za-z]/g) ?? []).length;
  if (letters > 0 && symbols >= letters * 0.5) return true;
  // A code keyword only counts when the text also has code structure, so a
  // natural request like "the new PKCE helper" is not mistaken for code.
  if (/\b(const|let|var|function|return|import|export|class|def|async|await)\b/.test(t) && /[=;{}()]/.test(t)) return true;
  return false;
}

/** Map one Unicode code point to a language bucket; null means the code point
 * carries no language signal (digit, punctuation, whitespace, emoji, symbol). */
function languageOfCodePoint(cp: number): TitleLanguageTag | null {
  // Hiragana / Katakana — exclusive to Japanese, so they outrank bare Han.
  if ((cp >= 0x3040 && cp <= 0x309f) || (cp >= 0x30a0 && cp <= 0x30ff) || (cp >= 0x31f0 && cp <= 0x31ff)) return "ja";
  // Hangul syllables / Jamo / compatibility Jamo.
  if ((cp >= 0xac00 && cp <= 0xd7af) || (cp >= 0x1100 && cp <= 0x11ff) || (cp >= 0x3130 && cp <= 0x318f)) return "ko";
  // Cyrillic.
  if ((cp >= 0x0400 && cp <= 0x052f) || (cp >= 0x2de0 && cp <= 0x2dff) || (cp >= 0xa640 && cp <= 0xa69f)) return "ru";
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
  // CJK ideographs — Chinese unless Japanese kana is present (see below).
  if (
    (cp >= 0x3400 && cp <= 0x4dbf) ||
    (cp >= 0x4e00 && cp <= 0x9fff) ||
    (cp >= 0xf900 && cp <= 0xfaff) ||
    (cp >= 0x20000 && cp <= 0x2ffff)
  ) {
    return "zh";
  }
  // Latin — English plus other Latin-script languages.
  if ((cp >= 0x0041 && cp <= 0x005a) || (cp >= 0x0061 && cp <= 0x007a) || (cp >= 0x00c0 && cp <= 0x024f) || (cp >= 0x1e00 && cp <= 0x1eff)) {
    return "latin";
  }
  return null;
}

/**
 * Pure language detection for the first user request. Counts language-bearing
 * characters and returns the dominant bucket, or null for code / placeholders
 * / text with no natural-language characters. Japanese Han characters are
 * folded into Japanese whenever kana is present. Ties go to the language whose
 * character appeared first.
 */
export function detectTitleLanguage(text: string): TitleLanguageTag | null {
  if (looksLikeCode(text)) return null;
  const counts: Partial<Record<TitleLanguageTag, number>> = {};
  for (const ch of text) {
    const tag = languageOfCodePoint(ch.codePointAt(0) ?? 0);
    if (tag) counts[tag] = (counts[tag] ?? 0) + 1;
  }
  if (counts.ja && counts.zh) {
    counts.ja = counts.ja + counts.zh;
    delete counts.zh;
  }
  let best: TitleLanguageTag | null = null;
  let bestCount = 0;
  for (const tag of Object.keys(counts) as TitleLanguageTag[]) {
    const count = counts[tag] ?? 0;
    if (count > bestCount) {
      best = tag;
      bestCount = count;
    }
  }
  return best;
}

/**
 * Deterministic post-generation check: does `title` actually carry the script
 * demanded by `language`? Uses the SAME character classifier as the request
 * detector, so the check cannot drift from the language pinned in the prompt.
 *
 * `null` and `latin` carry no single verifiable script → true (never reject).
 * Japanese also accepts bare Han: Japanese titles are routinely written in
 * kanji only, with no kana to tell them apart from Chinese.
 */
export function titleMatchesLanguage(title: string, language: TitleLanguageTag | null): boolean {
  if (!language || language === "latin") return true;
  let hasHan = false;
  for (const ch of title) {
    const tag = languageOfCodePoint(ch.codePointAt(0) ?? 0);
    if (tag === language) return true;
    if (tag === "zh") hasHan = true;
  }
  return language === "ja" && hasHan;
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
  retryLanguage?: ExplicitTitleLanguage;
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
    const language = detectTitleLanguage(title.request);
    // Latin-script requests include French / German / Spanish: pinning
    // "English" for all of them would be a language error. Keep only the
    // template's generic "follow the user's language" rule for those.
    const explicit: ExplicitTitleLanguage | null =
      language === null || language === "latin" ? null : language;
    const languageInstruction = explicit ? `Write the title in ${TITLE_LANGUAGE_NAMES[explicit]}.` : "";
    const cjk = language === "zh" || language === "ja" || language === "ko";
    const lengthConstraint = cjk ? "of 8 to 20 characters" : "of 6 to 10 words";
    const retry = options.retryLanguage;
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
    const existing = memory.existingFacts
      .map((fact) => `- ${fact.trim()}`)
      .filter((fact) => fact.length > 2)
      .slice(0, 60)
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
export function buildTitleRetryPrompt(request: string, language: ExplicitTitleLanguage): string {
  return buildFollowupPrompt({ title: { request } }, { retryLanguage: language });
}

export type TitleLanguageOutcome = "accept" | "retry-accepted" | "fallback";

export interface FollowupTitleResolution {
  /** Title to apply; `fallbackTitle` when both attempts fail. */
  title: string;
  language: TitleLanguageTag | null;
  /** Model title attempts actually made (1 normally, 2 after a retry). */
  attempts: number;
  retried: boolean;
  outcome: TitleLanguageOutcome;
}

/**
 * Resolve the final title with AT MOST ONE language-corrected retry. Pure
 * orchestration so it is testable without VSCode: the caller supplies the
 * single retry gateway call and the mechanical first-message truncation.
 * The normal path (first title is correct, or no script can be pinned) makes
 * zero extra calls.
 */
export async function resolveFollowupTitle(
  request: string,
  firstTitle: string,
  fallbackTitle: string,
  generateRetry: (prompt: string) => Promise<string | null>,
  log?: (message: string) => void,
): Promise<FollowupTitleResolution> {
  const language = detectTitleLanguage(request);
  if (language === null || language === "latin" || titleMatchesLanguage(firstTitle, language)) {
    return { title: firstTitle, language, attempts: 1, retried: false, outcome: "accept" };
  }
  log?.(`title language: expected ${language}, generated title carries no ${language} script; retrying once`);
  const retryTitle = (await generateRetry(buildTitleRetryPrompt(request, language)))?.trim() || null;
  if (retryTitle && titleMatchesLanguage(retryTitle, language)) {
    log?.(`title language: retry produced a ${language} title`);
    return { title: retryTitle, language, attempts: 2, retried: true, outcome: "retry-accepted" };
  }
  log?.(
    `title language: retry still lacks ${language} script; falling back to the message-truncated label (no third model call)`,
  );
  return { title: fallbackTitle, language, attempts: 2, retried: true, outcome: "fallback" };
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
