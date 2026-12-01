## Responsibility
VS Code 记忆服务：发现记忆文件、推送状态到 webview、保存/删除/改写/归档事实、触发抽取。

## Coupled files
- src/memory/files.ts
- src/memory/knowledge.ts

## Contract
导出 MemoryService、MemoryServiceOptions、MemoryWriteResult、MemoryConflictError、RewriteFactsResult、ArchiveFactsResult。

## Invariants
写入前比对 sha256，不一致抛 MemoryConflictError。工作区外文件只读。改写/归档仅作用于托管区块并先创建备份。