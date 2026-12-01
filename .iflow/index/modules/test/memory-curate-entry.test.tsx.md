## Responsibility
回归测试「整理记忆」的两个主动入口：记忆页按钮与 Composer `/memory-curate` 命令。

## Coupled files
`webview/src/components/MemoryCard.tsx`、`webview/src/components/Composer.tsx`。

## Contract
两条入口复用同一 host 通道 `curateMemoryNow`；回包 `memoryCurated` 携带 requestId。

## Invariants
jsdom 环境；旧回包不得结束新一轮 loading；失败须展示提示。