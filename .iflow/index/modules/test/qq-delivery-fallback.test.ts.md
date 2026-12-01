## Responsibility
Regression tests QQ outbound delivery fallback between passive and active channels and platform error-code traces.
## Coupled files
Imports QqService, QqBotAdapter, deliverViaQqBotAdapter, store fakes and Vitest.
## Contract
Covers passive-to-active and active-to-passive fallback, undelivered event, deliveryError, toast and health detail.
## Invariants
Both channels failing archives task_result_undelivered; error code 40054 appears in health detail.