## Responsibility
Tests terminal execution recorder, snapshots, resets, and report rendering.

## Coupled files
Imports `src/panel/terminal.js`, `shared/session-state.js`, and `shared/context-source.js`.

## Contract
Covers async output capture, record/output caps, snapshot lifecycle, openInTerminal, and report command extraction.

## Invariants
Recorder retains bounded output and records; reset clears singleton state; report truncates long input at display cap.