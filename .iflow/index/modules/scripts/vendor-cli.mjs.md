## Responsibility
Vendors @yuentao/iflow-cli into vendor/iflow-cli and syncs scripts/iflow-defaults to vendor/iflow-defaults.
## Coupled files
scripts/iflow-defaults, vendor/iflow-cli, vendor/iflow-defaults, vendor/iflow-fork.
## Contract
Supports --version, --from, --from-dir, --force; uses npm package @yuentao/iflow-cli; prunes scripts and reverse.
## Invariants
Uses SYNC_DEFAULT_DENYLIST/isSyncDenied; cleans temp dirs; supports local fork adoption.