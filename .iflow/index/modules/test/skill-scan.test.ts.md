## Responsibility
Tests skill root discovery, SKILL.md recognition, frontmatter parsing, visibility, and resolution.

## Coupled files
Uses skill-scan, skills service, assets service, and messages modules.

## Contract
Builds temp skill trees; asserts global/project roots, one-level SKILL.md, and invocation parsing.

## Invariants
Global root precedes project root; only one-level SKILL.md is valid; visibility filters apply.