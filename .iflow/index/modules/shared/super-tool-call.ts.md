## Responsibility
Classifies Super tool calls and resolves dispatch versus actions payloads.
## Coupled files
No coupled files confirmed from excerpts.
## Contract
Exports SuperToolCallKind, classifySuperToolName/Title, resolveSuperToolCallKind, classifySuperToolArgs.
## Invariants
Normalizes args JSON; infers kind from tool name, title, payload; conflicts return conflict.