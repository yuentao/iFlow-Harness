## Responsibility
测试 MessageList 复制回执与转录底部初始化 pill 文案。
## Coupled files
webview/src/components/MessageList; shared/messages
## Contract
覆盖复制成功 Check 图标、失败 toast、initializingReason 对应 pill 文案。
## Invariants
使用 jsdom 与 mock store；断言复制按钮和编辑消息 textarea 的 aria-label。