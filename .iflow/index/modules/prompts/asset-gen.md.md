## Responsibility
Generation template for iFlow CLI {{noun}} files. Requires full file output with YAML frontmatter and no fences.

## Coupled files
`prompts/enhance.md` — single-purpose rewrite template. `prompts/followup-title.md` — also output-only.

## Contract
Placeholders {{noun}}, {{contract}}, {{nameLine}}, {{requirement}}. Reply starts at `---`; no preamble or fences.

## Invariants
Body language follows the requirement. Frontmatter keys, `name`, tool names, paths and code identifiers stay verbatim.