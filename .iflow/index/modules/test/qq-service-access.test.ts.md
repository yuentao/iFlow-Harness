## Responsibility
Vitest suite for QqService inbound access control, whitelist, group mentions, disabled mode and pending users.

## Coupled files
test/qq-service.fixtures.js

## Contract
No exports; uses makeService, inbound, waitFor and LONG_OPENID to drive handleInboundMessage and task dispatch.

## Invariants
Unauthorized senders get no reply; disallowed groups are silent; enabled private text dispatches; pending users skip.