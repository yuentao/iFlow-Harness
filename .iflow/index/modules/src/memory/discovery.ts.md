## Responsibility
发现全局、祖先与递归记忆文件，并标注作用域与可编辑性。

## Coupled files
`shared/messages.js`、`src/memory/files.js`。

## Contract
导出 MemoryDiscoveryOptions、DiscoveredMemoryFile、discoverMemoryFiles。

## Invariants
递归扫描上限 200 文件、2000 目录；忽略 node_modules、.git 等目录。