## Responsibility
Discovers memory files across global, ancestor, and recursive project scopes. Returns path, scope, role, and editability.
## Coupled files
Import outline references messages and memory file helpers; uses Node fs/promises and path.
## Contract
Exports MemoryDiscoveryOptions, DiscoveredMemoryFile, discoverMemoryFiles.
## Invariants
Ignores common build/vendor dirs. Caps default 200 files and 2000 dirs. Dedupes resolved paths.