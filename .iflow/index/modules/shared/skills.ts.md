# shared/skills.ts

## Responsibility
Builds deterministic skill prompt payloads and re-exports skill invocation parsing.

## Coupled files
Imports shared/skill-scan.ts (via ./skill-scan.js).

## Contract
Exports buildSkillPrompt and re-exports SKILL_COMMAND, SkillInvocation, parseSkillInvocation.

## Invariants
Prepends baseDirectory note, keeps skill content verbatim, and omits blank parts when joining.