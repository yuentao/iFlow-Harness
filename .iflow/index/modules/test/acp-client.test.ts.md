## Responsibility
Vitest integration suite for `AcpClient` against a mock ACP agent: connect, sessions, MCP status, command building.

## Coupled files
Imports `../src/acp/client.js`, `../src/acp/cli-locator.js`, `../src/acp/protocol.js`; spawns the sibling mock agent.

## Contract
Test-only: `createClient` helper, `afterEach` dispose, assertions on session updates and `buildAcpCommand` args.

## Invariants
Suite timeout is 20000 ms; every created client is disposed; env flags select mock modes and session dump paths.