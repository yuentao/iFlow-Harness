## Responsibility
验证「整理记忆」入口：记忆页按钮与 Composer `/memory-curate` 复用 `curateMemoryNow`，并锁旧回包不结束新 loading。

## Coupled files
`webview/src/components/Composer`、`webview/src/components/MemoryCard`、`shared/messages`。

## Contract
测试 Composer 命令识别、MemorySection 按钮状态、requestId 回包与失败提示。

## Invariants
`curateMemoryNow` 与 `memoryCurated` 必须成对；旧 requestId 不得清除新一轮 loading。