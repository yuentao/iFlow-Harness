## Responsibility
Discovers global, ancestor and recursive memory files for curation.
## Coupled files
Imports node:fs/promises, node:path, ../../shared/messages.js and ./files.js helpers.
## Contract
Exports MemoryDiscoveryOptions, DiscoveredMemoryFile and discoverMemoryFiles.
## Invariants
De-duplicates resolved paths; ignores listed build/vendor dirs; defaults cap 200 files and 2,000 directories.