## Responsibility
Single reader for model-facing prompt templates; loads markdown text, renders placeholders and exposes named prompts.
## Coupled files
Imports markdown templates such as prompts/followup.md, prompts/init-index.md and prompts/knowledge.md.
## Contract
Exports loadPrompt, renderPrompt, loadPromptKeys, promptKey, USER_VISIBLE_PROMPT_TEMPLATES and efficiency prompts.
## Invariants
Markdown templates are imported as text and inlined at build; types come from prompts/md.d.ts.