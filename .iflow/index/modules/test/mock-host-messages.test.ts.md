## Responsibility
测试 dev/browser 预览的 createMockHost postMessage 处理器与线格式。
## Coupled files
耦合 webview/src/store、shared/messages；使用 vitest 与 jsdom。
## Contract
覆盖 snapshot、blockPatch、toast；regenerate 与 editAndResend 返回 toast 而非 warn。
## Invariants
删除 acquireVsCodeApi 全局；每例 vi.resetModules()；20s 超时。