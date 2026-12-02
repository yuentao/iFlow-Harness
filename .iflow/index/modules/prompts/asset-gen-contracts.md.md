## Responsibility

Reference contract describing required frontmatter and body semantics for generated command, agent, and skill assets.

## Coupled files

Supports prompt assets generated under `prompts/`; exact generator caller is not confirmed in the excerpt.

## Contract

Command has description and body; agent has name, description, allowed-tools; skill has name and description.

## Invariants

Names for agent and skill must exactly match the given name; body carries executable instructions.