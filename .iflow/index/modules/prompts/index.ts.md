## Responsibility
Single home for model-facing prompt templates; loads and renders named templates.
## Coupled files
prompts/followup.md, prompts/init-index.md, prompts/md.d.ts, vitest.config.ts, esbuild.mjs
## Contract
Exports loadPrompt, renderPrompt, loadPromptKeys, promptKey, USER_VISIBLE_PROMPT_TEMPLATES, USER_VISIBLE_LANGUAGE_RULE.
## Invariants
Templates are imported as text and inlined at build time. Placeholders use {{name}} syntax.