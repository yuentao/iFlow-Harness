## Responsibility
Skill discovery, path rules, and frontmatter parsing shared by host and WebView.
## Coupled files
Re-exported by shared/skills.ts; no VSCode imports in outline.
## Contract
Exports skill root and entry types, SKILL_ROOTS, path predicates, parseFrontmatter, frontmatterValue.
## Invariants
Global roots precede project roots; project roots require cwd; frontmatter parser normalizes CRLF.