## Responsibility
Integration tests for `AcpClient` against `mock-acp-agent.mjs`, covering connect, sessions, prompts, MCP status and command building.

## Coupled files
`src/acp/client.js`, `src/acp/cli-locator.js`, `src/acp/protocol.js`, `test/mock-acp-agent.mjs`

## Contract
Exercises `buildAcpCommand`, `MCP_SERVER_ALLOWLIST_FLAG` and `MCP_SERVER_ALLOWLIST_SENTINEL`. Uses `ACP_MOCK_MODE`, `ACP_MOCK_MCP_STATUS` and `ACP_MOCK_SESSION_DUMP` env switches. Disposes clients in `afterEach` with a 20s timeout.

## Invariants
All created clients are tracked in `clients` and disposed after each test. Sandbox-escape and allowlist cases are asserted through session update notifications.