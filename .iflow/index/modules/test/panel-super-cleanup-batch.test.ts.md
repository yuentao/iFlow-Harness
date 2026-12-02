## Responsibility
宿主侧测试：批量清理回执、串行清理、整批只发一条汇总 toast。

## Coupled files
导入 ../src/panel/panel.js、./vscode-stub.js。

## Contract
覆盖 cleanupBatch、单个 cleanup、toast 聚合与失败上报。

## Invariants
断言串行清理、单条汇总 toast、部分失败措辞真实、单个 cleanup 回执不变。