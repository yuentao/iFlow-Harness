# shared/skill-scan.ts

## Responsibility
Single source of truth for skill scanning, frontmatter parsing, visibility precedence and `/skill` invocation parsing shared by host and WebView.

## Coupled files
- `shared/skills.ts` re-exports `SKILL_COMMAND` and `parseSkillInvocation` from this module.

## Contract
Exports `SKILL_ROOTS`, `skillRoots`, `isSkillFileName`, `skillFilePath`, `isSkillRelativePath`, `parseFrontmatter`, `frontmatterValue`, `readSkillDescriptor`, `skillVisibility`, `withSkillVisibility`, `SKILL_COMMAND`, `parseSkillInvocation`.

## Invariants
Global skills are scanned before project skills; on a name clash the project copy is shadowed. Visibility is `loaded` | `shadowed` | `disabled`.
