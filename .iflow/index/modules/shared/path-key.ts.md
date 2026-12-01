## Responsibility
生成仅用于比较的路径键，统一解析、分隔符与 Windows 大小写。
## Coupled files
导入 `node:path`；未确认其他耦合文件。
## Contract
导出 `normalizePathKey`。
## Invariants
返回值不得用于文件系统访问；反斜杠转正斜杠；Windows 下转小写。