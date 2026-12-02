## Responsibility
Repro for internal prompt timeout and salvage through direct OpenAI-compatible streaming.

## Coupled files
`dist/src/acp/complete.js`; uses `node:fs`, `node:os`, `node:path` and `node:url`.

## Contract
Run with `--plain` or `--profile=<name>`; resolves the active API profile from terminal settings.

## Invariants
Uses the same enhance template and timeout, idle and salvage semantics as the panel internal prompt.