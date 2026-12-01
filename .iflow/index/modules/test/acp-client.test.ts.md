## Responsibility
Integration tests AcpClient against the mock ACP agent, covering sessions, updates, MCP status, commands, and disposal.
## Coupled files
No coupled repository files confirmed from excerpt.
## Contract
Exercises AcpClient.connect, newSession, prompt, mcpStatus, dispose, and buildAcpCommand allowlist flags.
## Invariants
Clients are disposed after each test; mock agent path is test/mock-acp-agent.mjs.