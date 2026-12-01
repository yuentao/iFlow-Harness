## Responsibility
Serves built webview assets over local HTTP for mock UI debugging.
## Coupled files
webview/dist is served; webview/src/store.ts createMockHost loads demo snapshots.
## Contract
Usage accepts optional port and directory arguments; defaults are port 8791 and dir webview/dist.
## Invariants
Invalid port exits; missing index.html exits; responses are no-store; server is local-only and read-only.