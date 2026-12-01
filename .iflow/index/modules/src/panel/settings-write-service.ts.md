## Responsibility
Reads and writes `iflow.*` settings and manages pending-write stash replay.
## Coupled files
No added-file coupling confirmed; uses VS Code configuration APIs.
## Contract
Exports `SettingsWriteServiceDeps` and `SettingsWriteService`.
## Invariants
Writes use single-key global update; failure toasts keep the real error reason.