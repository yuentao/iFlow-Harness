## Responsibility
Tests super worktree root placement, ancestor safety probes, and slug sanitization.

## Coupled files
Imports `src/panel/worktree.js`.

## Contract
Verifies sibling root, unsafe ancestor markers, safe fallback to global dir, and 24-char slug cap.

## Invariants
New root stays outside repoRoot; unsafe ancestor chains fall back to global directory; empty slug becomes `task`.