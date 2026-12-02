## Responsibility
按作用域与角色发现全局、祖先目录、工作区及遗留记忆文件并标注可编辑与注入状态。

## Coupled files
shared/messages.ts, src/memory/files.ts

## Contract
导出 discoverMemoryFiles、MemoryDiscoveryOptions 与 DiscoveredMemoryFile。

## Invariants
按规范化路径去重，跳过 IGNORE_DIRS 忽略目录，遵守 maxRecursiveFiles 与 maxDirectories 上限。