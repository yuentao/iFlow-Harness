## Responsibility
Defines QQBot QR bind protocol over HTTP: bind-key generation, secret decryption, connect URL, task creation and polling.

## Coupled files
No coupled source files are confirmed by the bounded outline.

## Contract
Exports protocol constants, HTTP/crypto interfaces, redaction, URL/task/poll helpers and `QqBotQrProtocol`.

## Invariants
Bind statuses map to continue/completed/expired; responses are size-limited and secrets are redacted.