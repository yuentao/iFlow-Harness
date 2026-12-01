## Responsibility
Behavioral anchors for QQ messages routed to the main session.
## Coupled files
Imports QqService, buildQqMainPrompt, store fakes and Vitest.
## Contract
Covers queue ack, FIFO injection when idle, source-wrapped prompt, per-turn result and restart notice.
## Invariants
Inbound does not spawn sub-session; busy main session queues; stopped tasks get no second reply.