# shared/skill-scan.ts

## Responsibility
Defines skill roots, frontmatter parsing, visibility resolution, and /skill command parsing.

## Coupled files
Re-exported by shared/skills.ts; no imports visible in outline.

## Contract
Exports SKILL_ROOTS, skillRoots, parseFrontmatter, readSkillDescriptor, skillVisibility, parseSkillInvocation.

## Invariants
Supports global and project scopes; global skill names shadow project skills of the same name.