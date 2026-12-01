## Responsibility
Spawns and controls an ACP agent process; routes JSON-RPC requests, callbacks, and fs boundary checks.
## Coupled files
src/acp/jsonrpc.ts, src/acp/protocol.ts.
## Contract
Exports AcpClient, AcpClientOptions, AcpClientCallbacks, PathBoundaryError.
## Invariants
Agent fs callbacks reject paths outside cwd and allowedRoots.