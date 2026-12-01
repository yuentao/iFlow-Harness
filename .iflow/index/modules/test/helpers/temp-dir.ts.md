## Responsibility
Test helper removes temp dirs with bounded retries and read-only bit clearing.

## Coupled files
src/panel/worktree.ts shares retry semantics.

## Contract
Exports removeTempDir(target); retries EPERM, EBUSY, ENOTEMPTY with bounded delays; throws final error.

## Invariants
lstat confirms deletion; clears read-only recursively; does not follow symlinks; never swallows failures.