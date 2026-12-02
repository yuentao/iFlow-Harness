## Responsibility
将文件路径规范化为跨平台一致的绝对路径比较键。

## Coupled files
仅依赖 Node 内置模块 node:path，无仓库内文件依赖。

## Contract
导出 normalizePathKey(target: string): string。

## Invariants
返回值仅用于比较不可访问文件系统；统一反斜杠为 /，win32 平台额外转为小写。