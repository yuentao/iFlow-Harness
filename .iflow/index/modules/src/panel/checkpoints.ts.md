## Responsibility
Manages shadow Git repositories and turn snapshots for session checkpoints.
## Coupled files
No added-file coupling confirmed; uses Git child processes and filesystem APIs.
## Contract
Exports `CheckpointLog` and `CheckpointManager`.
## Invariants
Git commands use a ten-second timeout and a 32 MB buffer.