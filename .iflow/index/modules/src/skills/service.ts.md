## Responsibility
Host-side skill scanning and resolution over global and project skill roots.
## Coupled files
shared/skill-scan.ts
## Contract
Exports scanSkills and resolveSkill; re-exports skillRoots, SkillEntry, and SkillRoot.
## Invariants
Global skill shadows a project skill with the same frontmatter name; missing names are skipped.