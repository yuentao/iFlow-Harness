## Responsibility
Prompt contract describing frontmatter keys for command, agent, and skill assets.
## Coupled files
`prompts/asset-gen-nouns.md`
## Contract
command needs `description`; agent needs `name`, `description`, `allowed-tools`; skill needs `name`, `description`.
## Invariants
Frontmatter keys are per asset kind; body is the prompt or instructions.