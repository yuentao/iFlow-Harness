## Responsibility
Vendors and prunes the iFlow CLI package into the repository.
## Coupled files
Reads scripts/iflow-defaults; writes vendor/iflow-defaults; uses vendor/iflow-cli and vendor/iflow-fork.
## Contract
CLI flags include --version, --from, --from-dir, --force; npm package is @yuentao/iflow-cli.
## Invariants
Defaults sync uses a denylist; prune dirs include scripts and reverse; temporary installs use tmpdir.