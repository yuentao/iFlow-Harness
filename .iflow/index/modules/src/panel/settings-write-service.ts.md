## Responsibility
Panel-owned `iflow.*` settings read/write and pending-write stash; extracted from `panel.ts`.
## Coupled files
src/panel/panel.ts, src/acp/jsonrpc.js
## Contract
Exports `SettingsWriteService` and its deps interface; owns stash probe, read, stash/drop, replay, and single-key write.
## Invariants
Writes use `getConfiguration("iflow").update(..., ConfigurationTarget.Global)`; failures surface `errorMessage(error)`.