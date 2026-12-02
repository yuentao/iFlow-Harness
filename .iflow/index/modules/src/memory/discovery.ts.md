## Responsibility
Discovers memory files across global home, ancestor directories and recursive workspace scan, classifying each by scope and role.

## Coupled files
`src/memory/files.js` for `displayPathFor`, `isWithin`, `memoryHome`, `resolveContextFileNames`. `shared/messages.js` for `MemoryScope` and `MemoryFileRole`.

## Contract
Exports `MemoryDiscoveryOptions`, `DiscoveredMemoryFile`, `discoverMemoryFiles`. Options accept `contextFileName`, `home`, `maxRecursiveFiles` (default 200) and `maxDirectories` (default 2000).

## Invariants
Scan skips `node_modules`, `.git`, `dist`, `build`, `out`, `coverage`, `vendor`, `.next`, `target`, `__pycache__`, `.venv`, `venv`. Paths are de-duplicated by resolved key, lower-cased on win32. Recursive scan stops at the project root boundary.