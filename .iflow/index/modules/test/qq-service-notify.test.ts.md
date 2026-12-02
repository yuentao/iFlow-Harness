## Responsibility
Tests main-session text sync, progress dedupe, channel filtering, long-text chunking, titleization and notifyBoundUser.
## Coupled files
Imports `./qq-service.fixtures.js`, `../src/qq/service.js`, `../shared/qq-task.js`.
## Contract
Uses makeService, inbound, seedTask, progress constant, shortTaskId, QqTask; deliverMainTurnText and notifyBoundUser.
## Invariants
Only injected main tasks deliver; whole-turn fingerprint dedupes; terminal, child and short text skipped.