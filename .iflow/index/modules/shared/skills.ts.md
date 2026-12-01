## Responsibility
Builds the prompt for a deterministic skill invocation and re-exports skill parsing.
## Coupled files
- `shared/skill-scan.ts`
## Contract
Exports buildSkillPrompt. Re-exports SKILL_COMMAND and parseSkillInvocation. Prompt contains base directory, body, and args.
## Invariants
Skill body is passed verbatim. Base directory locates bundled skill files only. Project files resolve against cwd.