# test/panel-init-delegate.test.ts

## Responsibility
Covers `/init` index delegation: progress events, skip timer, re-entry guard, dirty-memory handling and injected AGENTS.md writes.

## Coupled files
`src/panel/panel.ts` — ChatPanel under test.
`src/memory/init-index.ts` — `runIndexGeneration` (mocked via `vi.hoisted`).
`test/vscode-stub.ts` — `setConfigOverrides`, `setWorkspaceFolders`, `resetWorkspaceFoldersStub`.
`test/rm-temp-dir.ts` — temp dir cleanup.

## Contract
Mocks `runIndexGeneration`, captures posted `initIndexProgress` messages, and drives `handleWebviewMessage` with `/init`; `nodeIndexFs`, `emittingIndex`, `git` helpers build fixtures.

## Invariants
Temp repos are created with `fs.mkdtempSync` under `os.tmpdir()`; assertions read `p.initIndexRunId`, `p.initIndexSkipTimer` and AGENTS.md contents.
