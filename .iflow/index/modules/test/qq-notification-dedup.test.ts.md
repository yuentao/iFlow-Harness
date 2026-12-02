## Responsibility
Vitest regression suite for QQ notification-turn duplicate forwarding and short-window outbound similarity dedup.

## Coupled files
src/qq/service.js, src/qq/store.js, src/panel/panel.js, shared/qq-task.js, test/vscode-stub.js

## Contract
No exports; drives QqService and ChatPanel with in-memory store, stubbed host and normalizeQqOutboundText helpers.

## Invariants
Panel suppresses host notification turns; service dedups near-duplicate outbound text; real user replies remain deliverable.