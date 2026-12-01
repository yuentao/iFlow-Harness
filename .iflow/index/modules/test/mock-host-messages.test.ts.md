## Responsibility
测试 dev preview 的 createMockHost 对 postMessage 的 snapshot、blockPatch、toast 响应。
## Coupled files
shared/messages; webview/src/store
## Contract
覆盖 regenerate/editAndResend toast、blockPatch 锚点与尾部块更新。
## Invariants
未设置 acquireVsCodeApi；每例 vi.resetModules；jsdom message 监听。