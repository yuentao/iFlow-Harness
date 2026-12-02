## Responsibility
Single prompt loader and renderer bundling prompts/*.md templates for callers.

## Coupled files
prompts/md.d.ts, prompts/followup.md, prompts/init-index.md, prompts/knowledge.md, vitest.config.ts.

## Contract
Exports loadPrompt, renderPrompt, loadPromptKeys, promptKey, USER_VISIBLE_PROMPT_TEMPLATES, USER_VISIBLE_LANGUAGE_RULE.

## Invariants
Prompt templates are imported as inlined text strings via prompts/md.d.ts and esbuild.mjs text loader.