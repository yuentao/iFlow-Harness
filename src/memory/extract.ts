import type {
  Block,
  MemoryCandidateAction,
  MemoryCandidateUi,
  MemoryCategory,
  MemoryExistingFact,
  MemoryScope,
} from "../../shared/messages.js";
import { normalizeFact } from "../../shared/memory-format.js";
import { sha256 } from "./files.js";

export { normalizeFact } from "../../shared/memory-format.js";

export interface ExtractLimits {
  maxFacts?: number;
  maxInputChars?: number;
  minConfidence?: number;
}

const CATEGORIES = new Set<MemoryCategory>([
  "preference",
  "convention",
  "decision",
  "gotcha",
  "other",
]);

/**
 * Transcript excerpt for the memory task: the newest blocks, clipped to the
 * byte budget, as `User: … / Assistant: …` lines. The instruction text and the
 * JSON envelope spec live in the merged turn-end prompt
 * (shared/turn-followup.ts), so this stays a pure data builder.
 */
export function buildExtractionConversation(
  blocks: readonly Block[],
  limits: ExtractLimits = {},
): string {
  const maxInput = limits.maxInputChars ?? 6_000;
  const lines: string[] = [];
  let used = 0;
  for (let i = blocks.length - 1; i >= 0 && used < maxInput; i--) {
    const block = blocks[i];
    if (!block) continue;
    let text: string | null = null;
    if (block.kind === "user") text = block.text;
    else if (block.kind === "text" && !block.system) text = block.text;
    if (!text?.trim()) continue;
    const remaining = Math.max(0, maxInput - used);
    const trimmed = text.trim();
    const clipped = trimmed.length > remaining ? trimmed.slice(trimmed.length - remaining) : trimmed;
    if (!clipped) break;
    lines.unshift(`${block.kind === "user" ? "User" : "Assistant"}: ${clipped}`);
    used += clipped.length;
  }
  return lines.join("\n");
}

/**
 * Dedupe key: canonical normalization plus whitespace removal. A model often
 * inserts spaces between CJK characters ("回答 使用 中文") when restating a
 * stored fact; without this the host backstop would let the duplicate through.
 * `normalizeFact` itself stays untouched — it is the shared single source.
 */
function dedupeKey(text: string): string {
  return normalizeFact(text).replace(/\s+/g, "");
}

export interface ParseCandidateOptions extends ExtractLimits {
  /** Existing memory to compare against. Old string arrays still accepted. */
  existingFacts?: readonly (string | MemoryExistingFact)[];
  /** Scope-aware entries with the stable ids update candidates refer to. */
  existingMemory?: readonly MemoryExistingFact[];
  /** When false, project-scoped candidates are downgraded to global. */
  allowProject?: boolean;
}

/**
 * Parse + validate the model's JSON. Every failure degrades to [] — the host
 * never guesses a fact. Dedupe is normalized-text based (existing memory and
 * repeated candidates), and confidence < 0.6 is dropped. Update candidates
 * must point at a known `[id]` from the injected existing-memory list.
 */
export function parseCandidates(raw: string, options: ParseCandidateOptions = {}): MemoryCandidateUi[] {
  const maxFacts = options.maxFacts ?? 5;
  const minConfidence = options.minConfidence ?? 0.6;
  const allowProject = options.allowProject !== false;
  const first = raw.indexOf("{");
  const last = raw.lastIndexOf("}");
  if (first === -1 || last <= first) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.slice(first, last + 1));
  } catch {
    return [];
  }
  const facts = (parsed as { facts?: unknown })?.facts;
  if (!Array.isArray(facts)) return [];

  const structured: readonly MemoryExistingFact[] = [
    ...(options.existingMemory ?? []),
    ...(options.existingFacts ?? []).filter(
      (fact): fact is MemoryExistingFact => typeof fact !== "string",
    ),
  ];
  const targetById = new Map<string, MemoryExistingFact>();
  for (const fact of structured) {
    if (fact.id && !targetById.has(fact.id)) targetById.set(fact.id, fact);
  }
  // Host-side backstop: even a model that ignores the prompt cannot re-emit
  // an existing fact (dedupeKey collapses whitespace, punctuation and case).
  const seen = new Set<string>();
  for (const fact of structured) {
    const key = dedupeKey(fact.text);
    if (key) seen.add(key);
  }
  for (const fact of options.existingFacts ?? []) {
    const key = dedupeKey(typeof fact === "string" ? fact : fact.text);
    if (key) seen.add(key);
  }

  const out: MemoryCandidateUi[] = [];
  for (const item of facts) {
    if (out.length >= maxFacts) break;
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const text = typeof record.text === "string" ? record.text.trim() : "";
    if (text.length < 5 || text.length > 300) continue;
    const key = normalizeFact(text);
    const compareKey = dedupeKey(text);
    if (!compareKey || seen.has(compareKey)) continue;

    const action: MemoryCandidateAction = record.action === "update" ? "update" : "add";
    const target: MemoryExistingFact | undefined =
      action === "update" && typeof record.targetId === "string"
        ? targetById.get(record.targetId.trim())
        : undefined;
    if (action === "update" && !target) continue;
    // An update that lands on the very text it replaces is a no-op write.
    if (target && dedupeKey(target.text) === compareKey) continue;

    const scope: MemoryScope =
      target?.scope ?? (record.scope === "project" && allowProject ? "project" : "global");
    const category: MemoryCategory =
      typeof record.category === "string" && CATEGORIES.has(record.category as MemoryCategory)
        ? (record.category as MemoryCategory)
        : "other";
    const confidence =
      typeof record.confidence === "number" && Number.isFinite(record.confidence)
        ? record.confidence
        : 0.7;
    if (confidence < minConfidence) continue;

    seen.add(compareKey);
    out.push({
      id: sha256(target ? `update:${target.id}:${key}` : key).slice(0, 12),
      text,
      scope,
      category,
      confidence: Math.min(1, Math.max(0, confidence)),
      ...(target
        ? {
            action: "update" as const,
            targetId: target.id,
            targetText: target.text,
            targetPath: target.path,
          }
        : {}),
    });
  }
  return out;
}
