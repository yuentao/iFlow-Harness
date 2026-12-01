## Responsibility
测试 MessageList 的复制回执与转录底部初始化提示。
## Coupled files
耦合 MessageList、initialSessionState、SessionState；使用 vitest 与 jsdom。
## Contract
覆盖复制按钮 aria-label="复制"、Check 图标复位、错误 toast、initializingReason 提示。
## Invariants
2s 复位；失败发错误 toast；初始化提示按原因显示。