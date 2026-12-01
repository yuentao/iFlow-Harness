## Responsibility
Tests runQuiet child-process exit mapping in os-notify.

## Coupled files
Mocks node:child_process, uses EventEmitter and Vitest.

## Contract
Asserts runQuiet resolves exit code, signal kill as -1, and normal codes.

## Invariants
Null code with signal maps to -1. Numeric exit codes pass through.