## Responsibility
Builds deterministic skill prompts and re-exports skill invocation parsing.
## Coupled files
shared/skill-scan.ts
## Contract
Exports buildSkillPrompt and re-exports SKILL_COMMAND, parseSkillInvocation, SkillInvocation.
## Invariants
Skill payload injection is deterministic; parsing and frontmatter logic live in skill-scan.