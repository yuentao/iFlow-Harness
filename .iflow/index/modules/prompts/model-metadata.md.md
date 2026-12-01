## Responsibility
Prompt template for compiling model metadata JSON from supplied sources.
## Coupled files
No coupled files confirmed by inputs.
## Contract
Requires one JSON object with key models; entries carry name and source plus source-backed numeric fields.
## Invariants
Omit unknown keys; prices are USD per 1,000,000 tokens; at most {{maxEntries}} entries; no currency conversion.