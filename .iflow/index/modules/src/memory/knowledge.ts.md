## Responsibility
Builds and diffs `.iflow/knowledge/` sources, manages import blocks in index, produces knowledge prompts and digests.
## Coupled files
`src/memory/init-index.ts`, `src/memory/service.ts`
## Contract
Exports `KNOWLEDGE_DIR`, `KNOWLEDGE_INDEX`, `MANAGED_START`, `MANAGED_END`, `buildKnowledgeSources`, `diffKnowledgeSources`, `hasKnowledgeChanges`, `summarizeKnowledgeChanges`, `parseKnowledgeManifest`, `readManagedKnowledgeImports`, `setManagedKnowledgeBlock`, `buildWorkspaceTreeSummary`, `buildWorkspaceDigest`, `buildKnowledgePrompt`, `buildChangedKeyExcerpts`, `buildIncrementalKnowledgePrompt`, `sanitizeGeneratedMarkdown`.
## Invariants
Managed block delimited by `<!-- iflow-harness:knowledge:start -->` and end marker is preserved on rewrite.
