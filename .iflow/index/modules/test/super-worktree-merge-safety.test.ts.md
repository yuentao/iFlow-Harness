## Responsibility
Tests worktree merge safety, in-progress detection, and dependency-link isolation.

## Coupled files
Uses `src/panel/worktree.js` plus `node:fs`, `node:child_process`, `node:os`, and `node:path`.

## Contract
Covers mergeBranch, previewMerge, detectInProgress, createWorktree, probeGitRepo, and ensureSuperIsolationIgnored.

## Invariants
Fixtures require package.json for dependency probes; external links stay excluded.