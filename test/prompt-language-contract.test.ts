import { describe, expect, it } from "vitest";
import {
  USER_VISIBLE_LANGUAGE_RULE,
  USER_VISIBLE_PROMPT_TEMPLATES,
  loadPrompt,
} from "../prompts/index.js";

/**
 * Every template whose output a human reads must follow the language of the
 * user's request / conversation. The six templates phrase this slightly
 * differently; every variant below is contractually equivalent. A template
 * with NO matching clause is exactly the regression this test is here to
 * catch — widen this list only when a reviewer agrees a new phrasing is valid.
 */
const LANGUAGE_CONSTRAINT =
  /same language|language of the (?:request|conversation|facts|requirement)|language the user (?:actually )?used|output language follows the user|original (?:meaning and )?language/i;

/** Templates that are machine / input-only and must never be whitelisted. */
const MACHINE_ONLY_TEMPLATES = [
  "system-prompt",
  "system-prompt-child",
  "super-agent-task",
  "super-child-memory-rules",
  "init-index",
  "init-index-incremental",
  "knowledge",
  "knowledge-incremental",
  "ask-selection",
  "model-metadata",
];

describe("user-visible prompt language contract", () => {
  it("the canonical rule is itself a valid language constraint", () => {
    expect(USER_VISIBLE_LANGUAGE_RULE).toMatch(LANGUAGE_CONSTRAINT);
  });

  it.each(USER_VISIBLE_PROMPT_TEMPLATES)("%s carries a language constraint", (name) => {
    const template = loadPrompt(name);
    expect(template).toMatch(LANGUAGE_CONSTRAINT);
  });

  it("keeps machine / input-only templates out of the whitelist", () => {
    for (const name of MACHINE_ONLY_TEMPLATES) {
      expect(USER_VISIBLE_PROMPT_TEMPLATES).not.toContain(name);
    }
  });
});
