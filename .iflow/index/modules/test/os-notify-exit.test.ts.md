## Responsibility
Tests `runQuiet` in the OS notifier by mocking `node:child_process` spawn and driving the child through the real Node `exit` event.

## Coupled files
`src/acp/os-notify.ts` (subject under test). Local helper `driveExit` emits `exit` with (code, signal).

## Contract
`runQuiet` resolves 0 for exit code 0, 1 for exit code 1, and -1 when `code` is null and `signal` is `SIGKILL`.

## Invariants
Listeners are registered synchronously inside the promise executor, so an `exit` event emitted right after spawn is still observed.
