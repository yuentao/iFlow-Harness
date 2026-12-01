## Responsibility
Regression locks for the internal-host-strip MOD loader injected into the vendored iFlow bundle.

## Coupled files
vendor/iflow-fork/bundle/internal-host-strip-loader.cjs, vendor/iflow-fork/bundle/iflow.js, scripts/vendor-cli.mjs

## Contract
Pins loader.PATCHES anchors, strip(), allowWebTools(), filterWebTools(), scrubDefaultBaseUrl() and requireBaseUrl().

## Invariants
Committed bundle snapshot stays un-patched. IFLOW_INTERNAL_HOST_STRIP=0|false restores upstream behaviour.