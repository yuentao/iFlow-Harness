## Responsibility
Tests the API config isolation loader against on-disk settings, env isolation, and malformed JSON.
## Coupled files
No coupled repository files confirmed from excerpt.
## Contract
Loads api-config-isolation-loader.cjs and exercises intercept with SavePayload and STRIP_KEYS.
## Invariants
Uses temporary home directories and restores USERPROFILE, HOME, IFLOW_HARNESS, and IFLOW_API_ISOLATION.