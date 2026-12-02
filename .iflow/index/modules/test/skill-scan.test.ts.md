## Responsibility
Tests skill scanning, descriptor parsing, visibility filtering, resolution, and AssetsService skill state.
## Coupled files
Imports shared/skill-scan, src/skills/service, src/assets/service, shared/messages, Node fs/os/path, and vitest.
## Contract
Checks root ordering, one-level SKILL.md recognition, frontmatter parsing, visibility, resolution, and UI state.
## Invariants
Global skill root precedes project root; only one-level SKILL.md files are recognized; project root requires cwd.