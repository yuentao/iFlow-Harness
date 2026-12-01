## Responsibility
Validates QQ IDs, masks OpenIDs, and normalizes or serializes allow entries.
## Coupled files
No coupled file path confirmed in the provided excerpt.
## Contract
Exports QQ ID limits, isValidQqId, approval timeout, maskQqOpenId, and allow-entry helpers.
## Invariants
IDs match [A-Za-z0-9_-]+; masking uses eight stars and keeps four edge characters.