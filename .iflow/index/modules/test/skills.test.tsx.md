## Responsibility
Tests skill invocation parsing, prompt building, session skill state, and Composer slash-menu UI.

## Coupled files
Uses shared skills, session-state, messages, skills service, and Composer modules.

## Contract
Renders Composer in jsdom; asserts /skill entries, prompt payload, and state updates.

## Invariants
Skill body is verbatim; base directory locates only bundled files; project paths use cwd.