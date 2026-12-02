## Responsibility
封装扩展侧记忆服务 MemoryService：发现文件、读写/重写/归档记忆事实、备份恢复与对话抽取。

## Coupled files
摘要未显示仓库内相对导入路径。

## Contract
导出 MemoryService、MemoryServiceOptions、MemoryWriteResult、MemoryConflictError、RewriteFactsResult 等。

## Invariants
写入前以 sha256 校验并发冲突；重写与归档限定在 MEMORY_MARKER 区块内，并在修改前创建备份。