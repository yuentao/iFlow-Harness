## Responsibility
Tests image attachment size limits using decoded original bytes.

## Coupled files
src/panel/panel.js, src/panel/attachments.js, test/vscode-stub.js.

## Contract
Mirrors 8MB open limit and 5MB degrade limit; builds real base64 data; asserts ChatPanel behavior.

## Invariants
Compares decoded byte length, not base64 length; base64 overhead must not trigger rejection.