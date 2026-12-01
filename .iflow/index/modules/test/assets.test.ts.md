## Responsibility
Exercises AssetsService scanning, read/save/create/delete, and path rejection across command/agent/skill scopes.
## Coupled files
Depends on the assets service, shared message types, Node filesystem helpers, and vitest.
## Contract
Uses temp home and cwd, captures HostToWebview messages, and checks asset state/content/saved/deleted replies.
## Invariants
Commands scan recursively; agents are top-level; skills require per-directory manifests; outside paths are refused.