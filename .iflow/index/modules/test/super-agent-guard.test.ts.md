## Responsibility
Unit table tests for the child-session shell and file-write guard classifications in `shared/super-agent-guard.ts`.

## Coupled files
`shared/super-agent-guard.ts`

## Contract
Covers `classifyChildShellCommand` (inline deny, script inspection, `node_modules` symlink, `--prefix` installs, merge-state git pushes, read-only searches), `classifyChildToolCall`, `classifyChildFileWrite`, `extractShellCommand`, `isShellToolCall` and `pickChildPermissionOption`.

## Invariants
Path probes normalize Windows separators and case before matching. Deny/allow tables pair each command with its exact verdict.
