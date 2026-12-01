## Responsibility
Reads the top CHANGELOG.md version section and emits GitHub Actions outputs.
## Coupled files
CHANGELOG.md is the input; GITHUB_OUTPUT receives version and notes records.
## Contract
No exports; writes version= and notes<<CHANGELOG_NOTES_EOF records to GITHUB_OUTPUT.
## Invariants
Missing version entry exits non-zero; diagnostics go to stderr; multiline notes are sliced by index.