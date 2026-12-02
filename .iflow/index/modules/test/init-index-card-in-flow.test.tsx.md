## Responsibility
统一 init 卡片必须出现在消息流 init 那一轮附近而非面板底部常驻条；同时约束普通模式隐藏 /init 用户气泡、focusMode 保留气泡的行为。

## Coupled files
`webview/src/components/MessageList`、`shared/messages`（`initialSessionState`、`SessionState`）、`test/helpers/store-mock`（`createStoreMock`、`StoreMockState`）、`webview/src/i18n`（mock）。

## Contract
使用 `vi.hoisted` 保存 `state`/`focusMode`；`vi.mock("../webview/src/store")` 内动态 import `createStoreMock` 并由 `live()` 合成当前状态；`progress(overrides)` 造 `initIndexProgress` 消息。

## Invariants
锚点行既无气泡又无卡片时不留空 `.cv-block`。focusMode 下保留 /init 气泡，避免仅含 /init 的会话整屏空白。`ResizeObserver`/`IntersectionObserver` 被桩替换。