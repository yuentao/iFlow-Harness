## Responsibility
Tests child-shell and file-write guard classification for super-agent sessions.

## Coupled files
`test/super-agent-guard.test.ts`; imported guard module path is not shown in the outline.

## Contract
Covers shell allow/deny cases, repo and merge contexts, script probing, protected writes, and tool-call verdicts.

## Invariants
Protected paths and destructive operations are denied; read-only searches and trusted-context commands remain allowed.