# shared/skills.ts

## Responsibility
Builds the agent-facing text for a skill invocation and re-exports skill invocation parsing from `shared/skill-scan.ts`.

## Coupled files
- `shared/skill-scan.ts` (imports and re-exports).

## Contract
Exports `buildSkillPrompt({ baseDirectory, content, args })` and re-exports `SKILL_COMMAND`, `parseSkillInvocation`, type `SkillInvocation`.

## Invariants
Prompt part order: base-directory note, skill body, user instruction; empty parts dropped. Skill body is passed through verbatim, never rewritten.
