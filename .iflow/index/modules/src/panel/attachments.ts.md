## Responsibility
Stages dropped or pasted attachment bytes under a temporary session directory.
## Coupled files
No added-file coupling confirmed; uses Node temp-directory and filesystem APIs.
## Contract
Exports temp root, max age, byte-length helper, session-dir helper and stale sweep.
## Invariants
Stale attachment directories older than seven days are swept.