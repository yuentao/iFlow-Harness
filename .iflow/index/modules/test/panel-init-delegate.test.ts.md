## Responsibility
Tests `/init` index generation delegation, progress messages, skip/re-entry, and AGENTS.md memory injection.
## Coupled files
`src/panel/panel.js`, `src/memory/init-index.js`, `test/vscode-stub.js`, `test/rm-temp-dir.js`
## Contract
Mocks `runIndexGeneration`; posts `initIndexProgress` states with active/canSkip/skipped flags.
## Invariants
Concurrent `/init` calls share one run id; skip timer and dirty memory repo are exercised in temp dirs.