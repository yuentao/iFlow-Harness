## Responsibility
End-to-end check that ChatPanel.completeInternalPrompt sends the request body through the shared completion factory.

## Coupled files
- src/panel/panel.ts (ChatPanel, PanelServices)

## Contract
Asserts internal pure-text tasks funnel through the panel leaf to a real gateway. Captured bodies are parsed.

## Invariants
Real local gateway on 127.0.0.1, no module mocks. Servers close in afterEach. Storage lives in a temp dir.
