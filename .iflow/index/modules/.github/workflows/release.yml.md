## Responsibility
Release-branch packaging and publishing workflow.
## Coupled files
package.json, CHANGELOG.md.
## Contract
Reads version and notes from topmost CHANGELOG.md section; writes version into package.json before packaging.
## Invariants
Runs only on push to release or manual dispatch on release; concurrency does not cancel in-progress releases.