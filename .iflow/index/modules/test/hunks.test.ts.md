## Responsibility
Unit tests for per-hunk keep/revert diff model in shared/hunks.

## Coupled files
shared/hunks.js, shared/messages.js.

## Contract
Covers computeHunks, diffRows, replayHunks, HUNK_MAX; independent oracle validates hunk containment.

## Invariants
Empty diff yields no hunks; distant changes are independent; CRLF and 220-hunk cap cases.