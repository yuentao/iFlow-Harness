## Responsibility
Implements the QQBot `ChannelAdapter`, token refresh, socket handshake/resume, heartbeat and inbound dedupe.

## Coupled files
No coupled source files are confirmed by the bounded outline.

## Contract
Exports `QqBotAdapter`, transport/socket interfaces, `QQBOT_OP`, `QQBOT_INTENTS` and timeout constants.

## Invariants
Token refresh uses skew; resume failures are capped; duplicate inbound messages are suppressed by `msgId` TTL and cap.