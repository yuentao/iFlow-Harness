## Responsibility
Spawns the ACP child process and handles JSON-RPC lifecycle and workspace-bounded fs callbacks.

## Coupled files
src/acp/jsonrpc.ts, src/acp/protocol.ts

## Contract
Exports AcpClient, AcpClientOptions, AcpClientCallbacks, and PathBoundaryError.

## Invariants
ACP_PROTOCOL_VERSION is 1; file access is restricted to cwd and allowedRoots.