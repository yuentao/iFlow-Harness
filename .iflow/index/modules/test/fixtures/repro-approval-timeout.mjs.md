## Responsibility
Repro: a delayed cancelled permission response (approval timeout) still settles session/prompt; watchdog reports non-settlement.

## Coupled files
Imports dist/src/acp/client.js, dist/src/acp/cli-locator.js, node:path, node:url.

## Contract
AcpClient with promptTimeoutMs 0; onRequestPermission delays RESPONSE_DELAY_MS then returns cancelled; WATCHDOG_MS guards settlement.

## Invariants
Exits 2 when resolveVendoredEntry throws (missing CLI). REPRO_DELAY_MS defaults 8000, REPRO_WATCHDOG_MS defaults 120000.