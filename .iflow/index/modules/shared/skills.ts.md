## Responsibility
Skill invocation syntax and prompt builder shared by host and WebView.
## Coupled files
Re-exports shared/skill-scan.ts; buildSkillPrompt composes skill payload and user instruction.
## Contract
Exports SKILL_COMMAND, parseSkillInvocation, SkillInvocation, buildSkillPrompt.
## Invariants
Skill invocation is deterministic; panel injection bypasses CLI Skill tool confirmation.