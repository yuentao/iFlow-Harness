## Responsibility
Vendors @yuentao/iflow-cli into vendor/iflow-cli and prunes and patches the bundled CLI for packaging.

## Coupled files
package.json; src/acp/cli-locator.ts; vendor/iflow-cli; scripts/iflow-defaults; vendor/iflow-defaults.

## Contract
Flags: --version, --from, --from-dir, --force; installs via npm and applies loader patches.

## Invariants
Runtime resolves vendor/iflow-cli/bundle/entry.js; pruning was verified against CLI 0.5.19; no external fallback.