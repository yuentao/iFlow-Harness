## Responsibility
Prompt-engineering template that rewrites a user request to be clearer and more structured without executing it.

## Coupled files
`prompts/asset-gen.md` — another single-purpose template. `prompts/followup-title.md` — also output-only.

## Contract
Placeholder {{request}}. Output is the rewritten request only; no tools, no file reads, no quotation marks.

## Invariants
Original meaning and language preserved. Paths in the request are plain text, never opened.