## Responsibility
Pure QQ access-list logic: openid masking, ID validation, and allow-entry normalization/serialization.

## Coupled files
Referenced by `src/qq/settings-host.ts` and `src/qq/service.ts` for storage and approval timing.

## Contract
Exports ID length limits, `isValidQqId`, `QQ_APPROVAL_TIMEOUT_MINUTES`, and allow-entry helpers.

## Invariants
Masking is UI-only; matching uses full openid. `isValidQqId` rejects masked or whitespace-padded values and does not trim.