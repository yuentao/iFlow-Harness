## Responsibility
VS Code `MemoryService`: discovers memory files, appends/deletes facts, rewrites/archives managed sections, extracts facts, drives UI state.
## Coupled files
`src/memory/files.ts`, `src/memory/knowledge.ts`, `src/memory/extract.ts`
## Contract
Exports `MemoryServiceOptions`, `MemoryWriteResult`, `MemoryConflictError`, `RewriteFactsResult`, `ArchiveFactsResult`, `MemoryService`.
## Invariants
Writes go through `writeAtomic` with hash preconditions. Read-only files outside workspace reject edits. Project memory uses `# 项目记忆` template.
