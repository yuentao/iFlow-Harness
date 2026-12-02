## Responsibility
Host-side skill scan: walks global and project skill roots and projects parsed descriptors into `SkillEntry` values.

## Coupled files
Imports `../memory/files.js` (`readIfExists`) and `../../shared/skill-scan.js`; re-exports `skillRoots`.

## Contract
Exports `scanSkills`, `resolveSkill` and re-exports types `SkillEntry`, `SkillRoot`.

## Invariants
A global skill shadows a project skill of the same frontmatter name; missing roots and nameless skills are skipped.