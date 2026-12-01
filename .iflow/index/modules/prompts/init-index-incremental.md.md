## Responsibility
Prompt template for updating only the affected parts of an existing `.iflow/index` project map.

## Coupled files
Loaded as a template by `prompts/index.ts`.

## Contract
Emits cards only for files in the change set. Keys whose content is unchanged are omitted so the host keeps prior bytes.

## Invariants
Zero diff for unchanged files. Removed files go to `removePaths`. Every card keeps the four FRAS headings.
