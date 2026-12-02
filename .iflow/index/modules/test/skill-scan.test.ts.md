## Responsibility
Tests the skill-scan descriptor table, `SKILL.md` recognition, frontmatter parsing, skill resolution, and `AssetsService` skill listing.

## Coupled files
`shared/skill-scan.ts`, `shared/messages.ts`, `src/skills/service.ts`, `src/assets/service.ts`.

## Contract
Global root first; project root added only with a cwd. Only one-level `SKILL.md` files recognized. `parseSkillInvocation` extracts name and args. `AssetsService` replies with `AssetsStateUi` skills.

## Invariants
`skillRoots` order matters (global before project). Directory traversal must not escape one level. Temp dirs cleaned up in `afterEach`.