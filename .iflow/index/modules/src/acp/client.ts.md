## Responsibility
Spawns and manages an ACP child process with JSON-RPC and path boundaries.
## Coupled files
No coupled files confirmed from excerpts.
## Contract
Exports AcpClientOptions, AcpClientCallbacks, PathBoundaryError, AcpClient.
## Invariants
Enforces path boundary; graceful kill then tree kill; uses ACP protocol version 1.