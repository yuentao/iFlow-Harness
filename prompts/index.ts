/**
 * Single home for every model-facing prompt. The wording lives in `prompts/*.md`
 * and this module is the only reader; builders elsewhere just ask for a template
 * by name and fill its `{{placeholders}}`.
 *
 * Templates are English (the model-facing language of this product). The OUTPUT
 * language is declared inside each template instead: session titles, next-step
 * chips, and the knowledge index body follow the language of the user's request
 * / conversation.
 *
 * The `.md` files are imported as TEXT and inlined into `dist/extension.cjs` at
 * build time (esbuild `loader: { ".md": "text" }`), so an installed extension
 * ships no readable prompt files — see `.vscodeignore`. Types come from the
 * ambient `*.md` declaration in `md.d.ts`; vitest mirrors the same contract with
 * a text loader plugin in `vitest.config.ts`.
 *
 * The templates that must exist on disk are `system-prompt` (main session),
 * `system-prompt-child` (Super Agent child sessions, trimmed of the
 * main-session orchestration section), and `super-child-memory-rules` (the
 * generic discipline sheet injected into child sessions by the vendored CLI's
 * memory Mod). The CLI reads `IFLOW_SYSTEM_MD` / `IFLOW_SUPER_MEMORY_RULES` as
 * file paths, so `ChatPanel` materialises them into its own storage dir before
 * spawning each CLI process.
 *
 * A missing template or placeholder throws rather than degrading: sending the
 * model an instruction-less (or half-filled) prompt would silently produce junk.
 */

import askSelection from "./ask-selection.md";
import assetGen from "./asset-gen.md";
import assetGenContracts from "./asset-gen-contracts.md";
import assetGenNouns from "./asset-gen-nouns.md";
import efficiencySteady from "./efficiency-steady.md";
import efficiencyStrictInternal from "./efficiency-strict-internal.md";
import efficiencyStrict from "./efficiency-strict.md";
import efficiencyTurbo from "./efficiency-turbo.md";
import enhance from "./enhance.md";
import followup from "./followup.md";
import followupKeys from "./followup-keys.md";
import followupMemory from "./followup-memory.md";
import followupNextSteps from "./followup-next-steps.md";
import followupTitle from "./followup-title.md";
import initIndex from "./init-index.md";
import initIndexIncremental from "./init-index-incremental.md";
import knowledge from "./knowledge.md";
import knowledgeIncremental from "./knowledge-incremental.md";
import memoryCurate from "./memory-curate.md";
import modelMetadata from "./model-metadata.md";
import superAgentTask from "./super-agent-task.md";
import superChildMemoryRules from "./super-child-memory-rules.md";
import systemPrompt from "./system-prompt.md";
import systemPromptChild from "./system-prompt-child.md";

/** CRLF normalised to LF, trailing blank lines dropped. */
function normalize(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/\n+$/, "");
}

const templates: Record<string, string> = {
  "ask-selection": normalize(askSelection),
  "asset-gen": normalize(assetGen),
  "asset-gen-contracts": normalize(assetGenContracts),
  "asset-gen-nouns": normalize(assetGenNouns),
  "efficiency-steady": normalize(efficiencySteady),
  "efficiency-strict-internal": normalize(efficiencyStrictInternal),
  "efficiency-strict": normalize(efficiencyStrict),
  "efficiency-turbo": normalize(efficiencyTurbo),
  enhance: normalize(enhance),
  followup: normalize(followup),
  "followup-keys": normalize(followupKeys),
  "followup-memory": normalize(followupMemory),
  "followup-next-steps": normalize(followupNextSteps),
  "followup-title": normalize(followupTitle),
  "init-index": normalize(initIndex),
  "init-index-incremental": normalize(initIndexIncremental),
  knowledge: normalize(knowledge),
  "knowledge-incremental": normalize(knowledgeIncremental),
  "memory-curate": normalize(memoryCurate),
  "model-metadata": normalize(modelMetadata),
  "super-agent-task": normalize(superAgentTask),
  "super-child-memory-rules": normalize(superChildMemoryRules),
  "system-prompt": normalize(systemPrompt),
  "system-prompt-child": normalize(systemPromptChild),
};

/**
 * Whitelist of prompts whose OUTPUT is read by a human. Every one of these
 * must write in the language of the user's request / conversation, regardless
 * of the English prompt shell around it. This is the single source of truth
 * for that rule; `test/prompt-language-contract.test.ts` walks this list.
 *
 * When you register a NEW user-visible template in `templates` above, you MUST
 * add its name here AND give its `.md` a language clause equivalent to
 * `USER_VISIBLE_LANGUAGE_RULE` — otherwise the contract test fails. Do not
 * "fix" the test by widening it until an unconstrained template passes.
 *
 * Deliberately NOT in this whitelist — machine / input-only templates whose
 * output is parsed or fed back into the system, never shown as prose:
 *   - `system-prompt`, `system-prompt-child`
 *   - `super-agent-task`
 *   - `super-child-memory-rules`
 *   - `init-index`, `init-index-incremental`
 *   - `knowledge`, `knowledge-incremental`
 *   - `ask-selection`
 *   - `model-metadata`
 * Injected fragments (`asset-gen-contracts`, `asset-gen-nouns`,
 * `followup-keys`, `efficiency-steady`, `efficiency-strict`,
 * `efficiency-strict-internal`, `efficiency-turbo`) are likewise not
 * standalone user-visible output.
 */
export const USER_VISIBLE_PROMPT_TEMPLATES: readonly string[] = [
  "followup-title",
  "followup-next-steps",
  "followup-memory",
  "enhance",
  "memory-curate",
  "asset-gen",
];

/**
 * The authoritative phrasing of the language rule, in the same (English)
 * language as the templates themselves. Templates keep their own wording;
 * this sentence is the canonical reference for reviewers and is checked by
 * the contract test. It is NOT injected at runtime: prompt bytes stay exactly
 * as authored so generation cannot drift.
 */
export const USER_VISIBLE_LANGUAGE_RULE =
  "Write all user-visible output in the same language as the user's request or conversation, never because the surrounding prompt is English.";

/** Raw template text; throws when the name is not one of the registered templates. */
export function loadPrompt(name: string): string {
  const template = templates[name];
  if (template === undefined) throw new Error(`prompt template "${name}" is not registered in prompts/index.ts`);
  return template;
}

/**
 * 效率开关（`iflow.efficiencyMode`）注入的三段档位块。
 *
 * 生产方（宿主把块追加到 prompt 末尾 / 前置到子会话任务书）与消费方
 * （`shared/session-state.ts` 的 `findCliHistoryCut` 在比对 CLI 历史时从末尾
 * 剥除）必须用同一份字面量：一旦分叉，带档位块的轮次就再也对不上 CLI 里
 * 记录的原文，「删除用户消息 / 编辑重发」会静默退化成只删转录。
 */
export const EFFICIENCY_TURBO_PROMPT = templates["efficiency-turbo"]!;
export const EFFICIENCY_STRICT_PROMPT = templates["efficiency-strict"]!;
export const EFFICIENCY_STRICT_INTERNAL_HINT = templates["efficiency-strict-internal"]!;
export const EFFICIENCY_STEADY_PROMPT = templates["efficiency-steady"]!;

/**
 * Fill `{{placeholder}}` tokens in ONE pass, so a value that itself contains
 * `{{…}}` (the slash-command contract's `{{args}}`) is inserted verbatim and is
 * never re-expanded. A line that was only an optional placeholder collapses
 * instead of leaving a blank row — an absent Name line or tool-call line simply
 * disappears from the prompt.
 */
export function renderPrompt(name: string, vars: Record<string, string>): string {
  const template = loadPrompt(name);
  const lines: string[] = [];
  for (const line of template.split("\n")) {
    const optional = /\{\{\w+\}\}/.test(line);
    const filled = line.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => {
      const value = vars[key];
      if (value === undefined) throw new Error(`prompt "${name}" is missing variable "{{${key}}}"`);
      return value;
    });
    if (optional && filled === "") continue;
    lines.push(filled);
  }
  return lines.join("\n");
}

/**
 * Read a `key: value` template file into a map. The FIRST colon splits key from
 * value, so values may themselves contain colons (e.g. the frontmatter
 * contracts). Comment lines (`#`) and blank lines are skipped.
 */
export function loadPromptKeys(name: string): Record<string, string> {
  const entries: Record<string, string> = {};
  for (const line of loadPrompt(name).split("\n")) {
    if (!line || line.startsWith("#")) continue;
    const colon = line.indexOf(":");
    if (colon <= 0) continue;
    entries[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
  }
  return entries;
}

/** One entry of a keyed template; throws when the key is not in the file. */
export function promptKey(name: string, key: string): string {
  const value = loadPromptKeys(name)[key];
  if (!value) throw new Error(`prompt "${name}" has no entry "${key}"`);
  return value;
}