## Responsibility
Prompt template for writing an iFlow CLI {{noun}} file: YAML frontmatter block plus instruction body, complete file only.

## Coupled files
Fills the `{{contract}}`, `{{nameLine}}` and `{{requirement}}` placeholders supplied by the caller.

## Contract
Output starts with `---`, holds YAML frontmatter with `name`, and contains no explanation or markdown code fences.

## Invariants
Body language follows the requirement language. Frontmatter keys, tool and command names, paths and identifiers stay verbatim.
