## Responsibility
Resolves Super API endpoints and model choices from profiles, credentials, kernel defaults.
## Coupled files
No coupled files confirmed from excerpts.
## Contract
Exports SuperApiProfile, SuperEndpointInput, resolveSuperEndpoint, SuperModelInput, resolveSuperModel.
## Invariants
Prefers named profile, then active credentials, then kernel profile/default; trims and normalizes models.