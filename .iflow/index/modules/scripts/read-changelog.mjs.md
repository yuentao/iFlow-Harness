## Responsibility
Reads the top CHANGELOG.md release section and writes GitHub Actions outputs.

## Coupled files
`CHANGELOG.md` supplies the release heading and notes.

## Contract
Emits `version` and `notes` to `GITHUB_OUTPUT`; exits non-zero when missing.

## Invariants
Uses first `## [x.y.z]` heading; notes run to next `## `; diagnostics use stderr.