## Responsibility
Validates QQ IDs, masks OpenIDs, and normalizes or serializes allow-list entries.
## Coupled files
No coupled repo path confirmed from the provided outline.
## Contract
Exports ID limits, approval timeout, `isValidQqId`, `maskQqOpenId`, allow-entry normalizers, and serializers.
## Invariants
QQ IDs are 4–64 chars matching `[A-Za-z0-9_-]`; masking keeps 4 edge chars and 8 stars.