## Responsibility
Owns `iflow.*` settings reads/writes and the pending-write stash with toast reporting.
## Coupled files
No repo-local file coupling is shown in the excerpt.
## Contract
Exports SettingsWriteService and SettingsWriteServiceDeps.
## Invariants
Writes single keys with Global target; stashes unregistered keys in globalState; reports real rejection reasons.