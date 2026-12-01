## Responsibility
Serves built webview assets over local HTTP for debugging.
## Coupled files
webview/dist
## Contract
Static server defaults to 127.0.0.1:8791 and maps common extensions to MIME types.
## Invariants
Validates port 1-65535; requires index.html; no auth, read-only, no traversal protection.