## Responsibility
Pins `runQuiet` child-process exit mapping: exit code, null code with signal, and timer cleanup.

## Coupled files
`src/acp/os-notify.js` — exports `runQuiet` under test. `node:child_process` is mocked via `vi.hoisted`.

## Contract
Runs `runQuiet("fake-notifier", [])` against a faked `ChildProcess` `EventEmitter`.

## Invariants
Exit code `0` → `0`. Exit code `1` → `1`. Null code with `SIGKILL` → `-1`.
