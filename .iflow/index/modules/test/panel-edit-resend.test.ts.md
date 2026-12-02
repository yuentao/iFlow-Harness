# test/panel-edit-resend.test.ts

## Responsibility
Exercises ChatPanel edit/regenerate flow: edit-and-resend backfills prior turn text and `regenerate` rebuilds a prompt from stored blocks.

## Coupled files
`src/panel/panel.ts` — ChatPanel under test.
`shared/messages.ts` — Block, CheckpointUi, AGENT_ATTACHMENT_HEADER.
`test/vscode-stub.ts` — `setConfigOverrides`.

## Contract
Builds a fake `ExtensionContext` and watchers, spies `confirmAndRestoreCheckpointFiles`, stubs `promptWithRetry`, and drives `handleWebviewMessage` with `sendPrompt` / `regenerate`.

## Invariants
Temporary storage dirs are created under `os.tmpdir()`; assertions inspect `calls[].prompt` and `p.store.getState().blocks`.
