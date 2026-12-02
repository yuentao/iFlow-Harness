## Responsibility
Pure guard for super-agent child shell, tool, and file-write actions. Exports classification and permission helpers.

## Coupled files
No explicit coupled paths in provided outline.

## Contract
`classifyChildShellCommand`, `classifyChildToolCall`, `classifyChildFileWrite` return allow/deny and severity.

## Invariants
Protects `.git` and `.iflow/super`. Denies dependency installs, destructive git operations, protected paths, and symlink scripts.