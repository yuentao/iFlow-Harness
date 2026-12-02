## Responsibility
Skill discovery and parsing. Exports roots, frontmatter parsing, descriptors, visibility decisions, and `/skill` parsing.

## Coupled files
Re-exported by `shared/skills.ts`; no other explicit paths in outline.

## Contract
`skillRoots`, `parseFrontmatter`, `readSkillDescriptor`, `withSkillVisibility`, and `parseSkillInvocation` form the API.

## Invariants
Global skills are scanned before project skills. On name clash global wins; shadowed/disabled visibility is explicit.