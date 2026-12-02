## Responsibility
验证 webview resync 节流补发：`ready` 在 1s 窗口内不丢弃，窗口边界补发一次，整窗突发只补一次。

## Coupled files

## Contract
`@vitest-environment jsdom`。只 mock `acquireVsCodeApi`；`vi.resetModules()` 重置模块级 `lastResyncAt`/`resyncTimer`；用假定时器。

## Invariants
