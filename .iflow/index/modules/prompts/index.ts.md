## Responsibility
Loads the markdown prompt templates as text and exposes them to the rest of the extension.

## Coupled files
Imports `prompts/followup.md`, `prompts/system-prompt.md` and sibling `prompts/*.md` templates.

## Contract
Exports `loadPrompt(name)`, `USER_VISIBLE_PROMPT_TEMPLATES`, `USER_VISIBLE_LANGUAGE_RULE`, `EFFICIENCY_TURBO_PROMPT`, `EFFICIENCY_STEADY_PROMPT`.

## Invariants
Templates are inlined by esbuild's `.md` text loader. `prompts/md.d.ts` supplies the TypeScript declaration.
