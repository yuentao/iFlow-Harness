## Responsibility
Release-branch packaging and publishing workflow driven by CHANGELOG.md version and notes.
## Coupled files
`package.json`, `CHANGELOG.md`.
## Contract
Writes the CHANGELOG.md top version into package.json before packaging; manual dispatch is release-branch only.
## Invariants
Publishing uses contents: write and id-token: write; in-progress releases are never cancelled.