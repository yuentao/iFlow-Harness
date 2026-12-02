## Responsibility
Reads the top CHANGELOG.md section and emits GitHub Actions release outputs.

## Coupled files
Imports `node:fs` and reads `CHANGELOG.md`.

## Contract
Emits `version` and heredoc-delimited `notes` to `GITHUB_OUTPUT`; exits non-zero when missing.

## Invariants
Diagnostics go to stderr; heading-index slicing preserves multiline notes.