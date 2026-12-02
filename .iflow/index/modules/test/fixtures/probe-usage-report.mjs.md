## Responsibility
End-to-end probe for the ACP usage-report refactor against the vendored CLI bundle.

## Coupled files
`vendor/iflow-cli/bundle/entry.js`; uses Node `child_process` and `readline`.

## Contract
Requires working credentials; runs a default prompt and a prompt with `IFLOW_USAGE_REPORT=0`.

## Invariants
Default prompt exposes positive `usage.lastRequestInputTokens`; disabled reporting suppresses the field.