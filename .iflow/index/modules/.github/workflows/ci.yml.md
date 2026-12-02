## Responsibility
定义 release 分支的跨平台 CI 质量门禁工作流。

## Coupled files
vitest.config.ts, .github/workflows/release.yml

## Contract
在 ubuntu/windows/macos 上运行 l10n:check、typecheck、lint:deps、audit、test:coverage 与 build。

## Invariants
仅限 release 分支 push/PR 触发；vitest.config.ts 超时保持 10000ms，CI 覆盖率传 20000。