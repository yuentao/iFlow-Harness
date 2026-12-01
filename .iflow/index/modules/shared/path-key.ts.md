## Responsibility
生成路径比较键：解析绝对路径、统一为正斜杠，Windows 下转小写。
## Coupled files
输入未列出其他仓库耦合文件。
## Contract
导出 `normalizePathKey(target: string): string`。
## Invariants
返回值只用于比较，不得用于文件系统访问；Windows 大小写不敏感。