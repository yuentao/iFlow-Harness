## Responsibility
Serves built webview static assets over local HTTP for UI debugging.

## Coupled files
Imports `node:http`, `node:fs`, `node:path`; serves `webview/dist` by default.

## Contract
Accepts optional port and directory args; defaults to 8791 and `webview/dist`; maps MIME types.

## Invariants
Read-only local server; no auth or directory traversal protection; responses use no-store.