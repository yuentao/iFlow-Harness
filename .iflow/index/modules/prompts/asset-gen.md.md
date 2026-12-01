## Responsibility
Generation template that makes the model output one complete iFlow CLI {{noun}} file and nothing else.

## Coupled files
Sibling templates under prompts/, e.g. prompts/enhance.md and prompts/followup-title.md, share the same plain-text template style.

## Contract
Placeholders: {{noun}}, {{contract}}, {{nameLine}}, {{requirement}}. Output starts at the opening `---`; no preamble, no code fences.

## Invariants
Frontmatter keys, `name`, tool and command names, paths and JSON keys stay verbatim. Body language follows the requirement language.