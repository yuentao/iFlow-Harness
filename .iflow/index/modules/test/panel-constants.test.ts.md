## Responsibility
Reconciliation tests for shared constants and swallow helper.

## Coupled files
shared/panel-constants.js, shared/super-agent.js, shared/swallow.js, package.json.

## Contract
Reads package.json configuration schema. Compares timeout and concurrency constants; exercises swallow.

## Invariants
Constants match manifest defaults. swallow logs tag and message and never throws.