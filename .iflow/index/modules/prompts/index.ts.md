## Responsibility
Single reader for every model-facing prompt. Loads `prompts/*.md` text and fills `{{placeholder}}` values.
## Coupled files
`prompts/*.md` templates via text imports, `prompts/md.d.ts` types, esbuild and `vitest.config.ts` loaders.
## Contract
Exports loadPrompt, renderPrompt, loadPromptKeys, promptKey, USER_VISIBLE_* constants and EFFICIENCY_TURBO/STEADY_PROMPT.
## Invariants
Templates are inlined into `dist/extension.cjs` at build time, so an installed extension ships no prompt files.