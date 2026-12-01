## Responsibility
Skill discovery, frontmatter parsing, visibility rules, and invocation parsing.
## Coupled files
- `shared/skills.ts`
## Contract
Exports skill roots, frontmatter parsing, descriptors, visibility, SKILL_COMMAND, and parseSkillInvocation.
## Invariants
Global skills are scanned before project skills. Global name wins on a clash. Visibility is loaded, shadowed, or disabled.