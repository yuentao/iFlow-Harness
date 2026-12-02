## Responsibility
End-to-end test of the `ChatPanel` attachment flow: stages local files, sends a prompt, then inspects recorded prompt blocks and a regenerate message.

## Coupled files
`src/panel/panel.ts`, `test/vscode-stub.ts`, `shared/messages.ts`.

## Contract
A fake `ExtensionContext` with in-memory `globalState`/`workspaceState` and watcher doubles is passed through `PanelServices`; headers come from `AGENT_ATTACHMENT_HEADER`.

## Invariants
`hasAgentAttachmentBlock` must agree with the header the panel writes; temp storage dirs live under `node:os` and are removed after each case.
