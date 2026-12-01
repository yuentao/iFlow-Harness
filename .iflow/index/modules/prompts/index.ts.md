## Responsibility
Single reader for model-facing prompt templates; loads and fills {{placeholders}} by name.
## Coupled files
Imports prompts/followup.md, prompts/init-index.md, prompts/knowledge.md; types from prompts/md.d.ts.
## Contract
Exports loadPrompt, renderPrompt, loadPromptKeys, promptKey, USER_VISIBLE_* and efficiency prompt constants.
## Invariants
Template names map to imported markdown strings; renderPrompt replaces {{name}} tokens from vars.