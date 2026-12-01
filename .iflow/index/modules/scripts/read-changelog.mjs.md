## Responsibility
Extracts the top CHANGELOG section for release automation.
## Coupled files
CHANGELOG.md
## Contract
Reads CHANGELOG.md; finds first ## [x.y.z]; writes version and notes to GITHUB_OUTPUT.
## Invariants
Exits non-zero when version or notes missing; diagnostics go to stderr.