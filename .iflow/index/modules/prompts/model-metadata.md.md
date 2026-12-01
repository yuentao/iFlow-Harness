## Responsibility
Prompt template for compiling model context window, price and thinking metadata from supplied sources only.

## Coupled files
Loaded as a template by `prompts/index.ts`.

## Contract
Output is one JSON object with a single `models` array. Each entry carries a source id such as `S1`.

## Invariants
Keys the sources do not state are omitted. No currency conversion. At most one entry per model id.
