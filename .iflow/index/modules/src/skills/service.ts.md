## Responsibility
Host-side filesystem scan and resolution of skills under the global and project skill roots.

## Coupled files
`shared/skill-scan.js`, `src/memory/files.js`

## Contract
Exports async `scanSkills(roots)` returning `SkillEntry[]` and async `resolveSkill`. Re-exports `skillRoots` and types `SkillEntry`, `SkillRoot` from `shared/skill-scan.js`.

## Invariants
Skill name is the frontmatter `name`, not the directory name. Global skills shadow project skills with the same name. Missing roots are treated as no skills.