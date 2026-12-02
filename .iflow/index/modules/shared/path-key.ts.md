## Responsibility
生成路径比较键：path.resolve 后将分隔符统一为 `/`，Windows 上再转小写。

## Coupled files
仅导入 `node:path`；无同批内部依赖。

## Contract
导出 normalizePathKey(target: string): string。返回值只用于比较。

## Invariants
非 win32 平台保留原始大小写；返回值不得用于访问文件系统。
