## Responsibility
Tests `AssetsService` scanning, reading, saving, creating, and deleting commands, agents, and skills.
## Coupled files
`src/assets/service.js`; `shared/messages.js`; `test/assets.test.ts`.
## Contract
Uses temp home and workspace dirs; captures `HostToWebview` messages; asserts state, content, save, and delete replies.
## Invariants
Commands recurse; agents top-level; skills use SKILL.md. Invalid, missing-cwd, and outside paths are refused.