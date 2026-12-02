## Responsibility
End-to-end panel leaf test sends `ChatPanel.completeInternalPrompt` through a real local gateway.

## Coupled files
`src/panel/panel.ts`

## Contract
Exercises `ChatPanel`, `PanelServices`, and `runInternalPrompt` with fake gateway request bodies.

## Invariants
Fake gateway records parsed JSON bodies; `afterEach` closes servers; temp storage dir is removed.