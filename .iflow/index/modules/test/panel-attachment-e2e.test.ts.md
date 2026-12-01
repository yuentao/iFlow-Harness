## Responsibility
End-to-end tests for panel attachment blocks and regenerate handling.

## Coupled files
src/panel/panel.js, shared/messages.js, test/vscode-stub.js.

## Contract
Builds a ChatPanel with temp storage and watcher doubles. Sends user turns and inspects recorded prompts.

## Invariants
Attachment header appears in recorded prompts. Regenerate keeps user blocks and image captions.