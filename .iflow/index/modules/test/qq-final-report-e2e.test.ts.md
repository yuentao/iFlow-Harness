## Responsibility
End-to-end regression for QQ full final report through inbound, delegation injection, progress and summary.
## Coupled files
Imports QqService, store fakes and Vitest.
## Contract
Asserts final delivered text contains the complete report and is not suppressed by similarity dedupe.
## Invariants
Full report must survive final delivery; regression tied to commit 84e0501.