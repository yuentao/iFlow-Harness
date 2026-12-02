## Responsibility
Defines QQBot wire helpers: token request/parse, event normalization, send bodies and upload bodies.

## Coupled files
No coupled source files are confirmed by the bounded outline.

## Contract
Exports `cleanQqBotContent`, `normalizeQqBotEvent`, `buildAuthHeaders`, token/send/upload builders and parse helpers.

## Invariants
QQBot API endpoints and upload constants are fixed; normalized events become `InboundMessage` with attachments.