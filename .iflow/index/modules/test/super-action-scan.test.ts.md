## Responsibility
Regression tests for streamed `super-agent-actions` fenced blocks parsed by `extractSuperActions`.

## Coupled files
`test/super-action-scan.test.ts`, `../shared/super-agent.js`.

## Contract
Feeds every two- and three-way chunk split; records actions, invalid blocks, consumed offset, and counts.

## Invariants
`end` never advances past an unresolved valid fence; repeated scans do not execute actions twice.