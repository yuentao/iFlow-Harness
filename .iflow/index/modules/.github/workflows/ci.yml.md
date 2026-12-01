## Responsibility
Release-branch CI quality gate for install, i18n check, typecheck, dependency lint/audit, coverage tests, build.
## Coupled files
package.json, vitest.config.ts.
## Contract
Runs on ubuntu-latest, windows-latest, macos-latest with Node 22; uploads coverage/lcov.info.
## Invariants
Triggers only on pushes and PRs targeting release; test coverage step uses --testTimeout=20000.