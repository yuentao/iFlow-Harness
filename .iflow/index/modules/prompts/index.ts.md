## Responsibility
Loads markdown prompt templates and exposes named prompt constants.
## Coupled files
Imports 21 prompt `.md` files in `prompts/`; typed by `prompts/md.d.ts`.
## Contract
Exports `loadPrompt` and prompt constants including `USER_VISIBLE_PROMPT_TEMPLATES` and `EFFICIENCY_TURBO_PROMPT`.
## Invariants
Template keys map to imported markdown text; `loadPrompt` reads the templates map.