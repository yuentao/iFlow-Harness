## Responsibility
Owns shadow-git checkpoint repos, file capture, commit rewriting, size accounting, and custom directory resolution.

## Coupled files
No in-repo imports are shown; uses node:os, node:path, node:crypto, node:fs/promises, node:child_process, node:util.

## Contract
Exports CheckpointManager and CheckpointLog; key methods are captureTurn, rewriteKeptShas, skippedFiles, safeSessionId.

## Invariants
Uses bare repo via --git-dir and --work-tree; never opens user .git; git calls are async execFile with timeout.