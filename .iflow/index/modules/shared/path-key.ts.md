## Responsibility
生成仅用于比较的路径键。

## Coupled files
node:path。

## Contract
导出 normalizePathKey(target: string): string。

## Invariants
先 resolve 再统一为 "/"；Windows 上转小写；返回值不可用于访问文件系统。