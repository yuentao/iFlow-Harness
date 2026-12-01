## Responsibility
Skill invocation surface: re-exports scan and parse helpers and builds the injected skill prompt.

## Coupled files
Re-exports SKILL_COMMAND, parseSkillInvocation and SkillInvocation from ./skill-scan.js.

## Contract
Exports buildSkillPrompt(input) plus the re-exported skill command constant and invocation parser.

## Invariants
Panel resolves the skill itself so `/skill <name>` is deterministic rather than model-invoked.