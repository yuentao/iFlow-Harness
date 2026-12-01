## Responsibility
ACP harness CLI script.

## Coupled files
dist/src/acp/client.js, dist/src/acp/cli-locator.js, dist/src/panel/wire-log.js

## Contract
Parses --record, --probe, --prompt, --credentials; resolves credentials; drives ACP client.

## Invariants
Supports only openai-compatible provider; masks secrets in logs.