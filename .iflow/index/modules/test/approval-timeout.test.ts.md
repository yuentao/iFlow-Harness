## Responsibility
Tests approval and user-question timeouts in `ChatPanel`, including post-rejection idle behavior.

## Coupled files
`src/panel/panel.js`, `src/acp/protocol.js`

## Contract
Drives `requestPermissionFromUser` and `userQuestionsFromAgent` against a fake `vscode.ExtensionContext` and fake client.

## Invariants
Approval timeout is `5 * 60_000` ms; post-rejection idle window is `120_000` ms. Temp storage directories are removed after each test.