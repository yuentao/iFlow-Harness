## Responsibility
`MessageList` 的复制回执与转录底部浮动 pill 文案测试。

## Coupled files
`webview/src/components/MessageList`, `shared/messages`

## Contract
mock `webview/src/store` 与 `webview/src/i18n`；按 `initializingReason` 断言文案，复制按钮断言图标与 toast。

## Invariants
jsdom 环境；`notify` 为 `vi.fn()` 桩。断言按钮 `aria-label="复制"`。
