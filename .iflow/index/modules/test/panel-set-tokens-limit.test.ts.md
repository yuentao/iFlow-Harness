## Responsibility
回归锁定模型热切换成功后串行推送 `session/set_tokens_limit`，窗口口径与 spawnEnv 一致。

## Coupled files
- `src/panel/panel.ts`
- `src/acp/models-query.ts`

## Contract
用 IFLOW_HOME 指向临时目录保持 hermetic，断言 set_model 与 set_tokens_limit 顺序且其间不并发发 prompt。

## Invariants
窗口来源为 user override → active profile → settings 顶层 → 内建对照表；完全无依据时不推送；刻意不用 vi.mock 以避免跨测试文件泄漏。
