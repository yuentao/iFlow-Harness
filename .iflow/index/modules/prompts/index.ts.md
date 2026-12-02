## Responsibility
Single reader of every `prompts/*.md` template. Imports them as text and fills `{{placeholders}}`.

## Coupled files
`prompts/followup.md`, `prompts/init-index.md`, `prompts/init-index-incremental.md`, `prompts/knowledge.md`, `prompts/knowledge-incremental.md`, `prompts/memory-curate.md`, `prompts/md.d.ts`

## Contract
Exports `loadPrompt`, `renderPrompt`, `loadPromptKeys`, `promptKey`, `USER_VISIBLE_PROMPT_TEMPLATES`, `USER_VISIBLE_LANGUAGE_RULE`, `EFFICIENCY_TURBO_PROMPT`, `EFFICIENCY_STEADY_PROMPT`.

## Invariants
Templates are English; output language is declared inside each template. `.md` files are inlined at build time.