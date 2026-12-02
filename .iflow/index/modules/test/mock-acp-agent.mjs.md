# test/mock-acp-agent.mjs

## Responsibility
Mock ACP agent for integration tests; speaks NDJSON JSON-RPC on stdio and scripts updates/failures.

## Coupled files
Imports `node:fs`; dumps env/session/argv/auth via `ACP_MOCK_*` environment variables.

## Contract
Handles initialize, session/new, prompt, permission, sandbox escape, MCP status, think config.

## Invariants
Dumps are best effort; session/auth dumps append JSONL; sandbox escape asks client to write outside session.