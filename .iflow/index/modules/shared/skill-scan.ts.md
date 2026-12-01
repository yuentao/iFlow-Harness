## Responsibility
Skill discovery primitives: root resolution, file naming, relative-path checks and frontmatter parsing.

## Coupled files
No imports shown in the provided outline.

## Contract
Exports SKILL_ROOTS, skillRoots, isSkillFileName, skillFilePath, isSkillRelativePath and frontmatter helpers.

## Invariants
Global roots resolve against home and project roots against cwd; frontmatter parsing normalizes CRLF.