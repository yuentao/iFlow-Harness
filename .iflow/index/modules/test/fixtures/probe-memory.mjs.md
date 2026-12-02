## Responsibility
Phase 0 probe for CLI-side memory loading through ACP session creation and context report.

## Coupled files
`dist/src/acp/client.js`, `dist/src/acp/cli-locator.js`; writes `test/fixtures/probe-memory-context.txt`.

## Contract
Run `node test/fixtures/probe-memory.mjs` after `npm run build`; uses a temporary IFLOW_HOME and settings copy.

## Invariants
No prompt is sent; markers prove global, project, relative-import and legacy memory behavior.