## Responsibility
Tests /skill invocation parsing, prompt construction, session skill state, and Composer slash-menu rendering.
## Coupled files
Imports shared/skills, session-state, messages, src/skills/service, Composer, React/ReactDOM, and vitest under jsdom.
## Contract
Covers /skill name with optional args, prompt base directory/body/instruction, session skills meta, and Composer entries.
## Invariants
Skill bodies are transported verbatim; base directory locates bundled files only; project paths use cwd.