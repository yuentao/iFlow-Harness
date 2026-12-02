## Responsibility
Owns official QQBot QR bind session lifecycle, QR data URL validation, credential normalization and failure redaction.

## Coupled files
Imports `../../../shared/messages.js` for `isQrDataUrl`.

## Contract
Exports `QqBotBindSession`, `QqBotCredentials`, `QrProgressPhase` and bind dependency interfaces.

## Invariants
`appSecret` is passed only via `onSuccess`; failures are redacted; incomplete credentials fail without partial output.