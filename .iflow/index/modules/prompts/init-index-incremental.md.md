## Responsibility
Prompt template guiding incremental updates to the .iflow/index/ project map.

## Coupled files
prompts/index.ts imports prompts/init-index-incremental.md as text.

## Contract
Instructs model to emit JSON with upsertCards, removePaths, optional root and incomplete from inputs.

## Invariants
Cards require four FRAS headings under 120 chars; unchanged cards and symbols/deps keys must be omitted.