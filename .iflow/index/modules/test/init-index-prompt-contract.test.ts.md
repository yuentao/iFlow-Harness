## Responsibility
Verifies the `init-index` and `init-index-incremental` prompts document index root structure and reference rules.

## Coupled files
Loads prompts through `prompts/index.js` using `loadPrompt` for both init prompt names.

## Contract
Checks `# Project Index`, `## Modules`, `## Groups`, backticked references, and host-generated symbols/deps.

## Invariants
Prompt text forbids `@` inside the index; only `@.iflow/index/root.md` is allowed as the AGENTS.md entry.