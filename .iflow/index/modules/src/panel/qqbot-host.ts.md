## Responsibility
QQ Bot host adapter; builds managed status and QR login messages; wires QR protocol, transport, secrets, and delivery.
## Coupled files
shared/messages.js, src/qq/config.js, src/qq/qqbot/adapter.js, src/qq/qqbot/protocol-client.js, src/qq/qqbot/ws-transport.js
## Contract
Exports managed status/QR message builders and `QQBOT_APP_ID_SECRET_KEY`; outline is truncated after the initial API.
## Invariants
Outline is truncated; full QR-login lifecycle and secret-redaction invariants are not verifiable.