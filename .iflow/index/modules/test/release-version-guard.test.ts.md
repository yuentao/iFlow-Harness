## Responsibility
Guards release version consistency: package.json.version must equal top CHANGELOG.md version.

## Coupled files
package.json, CHANGELOG.md, scripts/read-changelog.mjs.

## Contract
Reads top x.y.z heading and compares with package.json.version.

## Invariants
Throws when CHANGELOG.md lacks a top version heading. Test fails on mismatch.