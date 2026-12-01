## Responsibility
Vitest 配置，提供 .md 文本插件、vscode 别名与覆盖率阈值。

## Coupled files
导入 node:fs、node:path、vitest/config；别名指向 test/vscode-stub.ts。

## Contract
测试包含 test/**/*.test.{ts,tsx}；maxWorkers 为 4；testTimeout 与 hookTimeout 为 10s。

## Invariants
覆盖率 provider 为 v8；阈值 lines 78、functions 74、statements 75、branches 68。