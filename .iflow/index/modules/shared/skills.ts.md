## Responsibility
Skill prompt construction for host and WebView. Re-exports parser and command from `shared/skill-scan.ts`.

## Coupled files
`shared/skill-scan.ts` is the source of truth for invocation parsing and scan/visibility semantics.

## Contract
`buildSkillPrompt({ baseDirectory, content, args })` joins base-directory note, skill body, and user instruction.

## Invariants
Skill body is transported verbatim and never rewritten. Project-relative paths resolve against current working directory.