## Responsibility
QQ allow-list and OpenID helpers: ID validation, OpenID masking, approval timeout and allow-entry normalization.

## Coupled files
No imports shown in the provided outline.

## Contract
Exports QQ_ID_MIN/MAX_LENGTH (4/64), isValidQqId, maskQqOpenId, normalizeQqAllowEntry/Entries, serializeQqAllowEntries.

## Invariants
QQ_ID_PATTERN is /^[A-Za-z0-9_-]+$/u; QQ_APPROVAL_TIMEOUT_MINUTES is 4; masks keep 4 edge characters.