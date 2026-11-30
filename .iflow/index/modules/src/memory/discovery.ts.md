## Responsibility
Discovers memory files across global, workspace, and ancestor locations with scope and role metadata.
## Coupled files
shared/messages.js.
## Contract
Exports MemoryDiscoveryOptions, DiscoveredMemoryFile, discoverMemoryFiles.
## Invariants
Deduplicates discovered files by resolved path; ignores configured directories.