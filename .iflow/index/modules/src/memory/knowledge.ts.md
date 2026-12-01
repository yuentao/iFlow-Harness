## Responsibility
Knowledge source tracking: build/diff/summarize, manifest parse, managed imports, workspace digest and prompts.

## Coupled files
None confirmed in excerpt.

## Contract
Exports knowledge constants, source diff/summarize, manifest parse, managed import helpers, digest/prompt builders, sanitize.

## Invariants
Managed imports sit between knowledge markers. Index is index.md under .iflow/knowledge. Generated markdown is sanitized.