## Responsibility
Tests webview resync throttling for unanchorable blockPatch requests.

## Coupled files
webview/src/store, shared/messages.

## Contract
Uses fake timers and mocked acquireVsCodeApi. Counts ready postMessages.

## Invariants
First mismatch sends ready immediately. Second within 1s sends at window boundary. Burst sends one trailing.