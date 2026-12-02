## Responsibility
Prompt template instructing the model to emit a complete iFlow CLI {{noun}} file (YAML frontmatter plus body) with no preamble or code fences.

## Coupled files
None confirmed from inputs.

## Contract
Interpolates `{{contract}}`, `{{nameLine}}`, `{{requirement}}`. Output must start with `---` and contain only the file content.

## Invariants
Body and descriptive fields use the requirement's language; frontmatter keys, `name`, tool names, command names, paths and identifiers stay verbatim.
