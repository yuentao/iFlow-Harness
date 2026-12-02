## Responsibility
Spawns the ACP child process, speaks JSON-RPC, and mediates filesystem and session callbacks.

## Coupled files
Imports `./jsonrpc.js` and `./protocol.js`; uses `node:child_process`, `node:fs`, `node:path`.

## Contract
Exports `AcpClient`, `AcpClientOptions`, `AcpClientCallbacks`, `PathBoundaryError`.

## Invariants
Filesystem access is restricted to `cwd` plus `allowedRoots`; path traversal outside roots throws.