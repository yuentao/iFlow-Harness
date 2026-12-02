## Responsibility
Validates provider preset ids, endpoints, labels, guidance links, and base-URL matching.

## Coupled files
Imports PROVIDER_PRESETS and matchProviderPreset from the shared provider-presets module.

## Contract
Checks unique ids and endpoints, https links, non-empty notes, and matchProviderPreset normalization.

## Invariants
Discontinued iFlow open-platform presets stay unlisted and unmatched.