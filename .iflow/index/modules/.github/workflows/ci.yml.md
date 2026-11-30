## Responsibility
Release-branch CI quality gate for install, l10n check, typecheck, lint, audit, tests, and build.
## Coupled files
`package.json`, `l10n/source.en.json`, `vitest.config.ts`, `coverage/lcov.info`.
## Contract
Runs on push and pull_request targeting release across Ubuntu, Windows, and macOS with Node 22.
## Invariants
Test coverage uses --testTimeout=20000; vitest.config.ts keeps 5000ms defaults.