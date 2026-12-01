## Responsibility
Vendors @yuentao/iflow-cli and syncs default configuration files.
## Coupled files
scripts/iflow-defaults, vendor/iflow-cli, vendor/iflow-defaults, vendor/iflow-fork
## Contract
Copies or adopts CLI bundles, prunes directories/packages, and syncs defaults from scripts/iflow-defaults.
## Invariants
Supports --version, --from, --from-dir, --force; sync denylist and prune lists constrain copied files.