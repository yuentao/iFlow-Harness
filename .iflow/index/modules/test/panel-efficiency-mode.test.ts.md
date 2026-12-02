# test/panel-efficiency-mode.test.ts

## Responsibility
Verifies efficiency-mode prompt injection: steady vs turbo system prompts, per-turn persistence, and suppression of hidden child-session turns.

## Coupled files
`src/panel/panel.ts` — ChatPanel under test.
`prompts/index.ts` — `EFFICIENCY_STEADY_PROMPT`, `EFFICIENCY_TURBO_PROMPT`.
`test/vscode-stub.ts` — `setConfigOverrides`.

## Contract
Uses `makeContext` / `makeWatchers`, stubs `promptWithRetry` into `calls`, and sends `sendPrompt`, `regenerate`, and `p.sendPrompt` with hidden flags.

## Invariants
`textsOf(call)` collects prompt block text; mode state is held in the fake workspace/global memento map.
