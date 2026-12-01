## Responsibility
Tests ChatPanel edit/resend, regenerate, checkpoint restore, and child-session prompt routing with mocked clients.
## Coupled files
`src/panel/panel.js`, `shared/messages.js`, `test/vscode-stub.js`
## Contract
Drives `handleWebviewMessage` with `sendPrompt`/`regenerate`; inspects prompt calls, blocks, toasts, and notices.
## Invariants
Uses temp `storageDir`; mocks `confirmAndRestoreCheckpointFiles`; keeps user blocks stable across resend.