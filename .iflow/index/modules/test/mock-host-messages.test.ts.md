## Responsibility
开发预览 `createMockHost` 的 postMessage 线格式测试。

## Coupled files
`webview/src/store`, `shared/messages`

## Contract
以 `vi.resetModules()` 取新模块实例；断言 `snapshot`/`blockPatch`/`toast` 三种消息。

## Invariants
jsdom 环境且不设 `acquireVsCodeApi`。用例超时设为 `TEST_TIMEOUT_MS`（20s）。
