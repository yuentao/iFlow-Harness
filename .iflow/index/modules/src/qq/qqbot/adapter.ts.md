## Responsibility
QQBot gateway adapter implementing channel contract: access token, WS handshake/resume, heartbeat, inbound normalization and rich-media upload.

## Coupled files
`src/qq/adapter/types.ts`

## Contract
Exports `QqBotAdapter`, `QqBotTransport`, `QqBotSocket`, `QQBOT_OP`, `QQBOT_INTENTS`, timeout/reconnect constants and `QqBotAdapterDeps`.

## Invariants
Token refreshed with `TOKEN_REFRESH_SKEW_MS` skew; resume attempts capped by `DEFAULT_QQBOT_RESUME_MAX_FAILURES`; inbound de-dup window `SEEN_INBOUND_TTL_MS`/`SEEN_INBOUND_LIMIT`.
