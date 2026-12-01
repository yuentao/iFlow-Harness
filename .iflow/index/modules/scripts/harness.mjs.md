## Responsibility
M0 harness that drives the real iFlow CLI over ACP for handshake, session, and prompt checks.
## Coupled files
Uses ACP client, CLI locator, and wire-log modules; records wire logs under test/fixtures.
## Contract
Supports --record, --probe, --prompt, --credentials; credentials come from a file or IFLOW_HARNESS_* env vars.
## Invariants
No tool calls are allowed; permission requests are denied; credentials are redacted from wire logs and errors.