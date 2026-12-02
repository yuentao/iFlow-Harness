## Responsibility
守卫 vendored CLI 的 `saveSettings` 原子写：检查 bundle 接线与 helper 行为。

## Coupled files
`vendor/iflow-fork/bundle/iflow.js`、`vendor/iflow-fork/bundle/atomic-settings-write.cjs`。

## Contract
用 `FakeFs` 验证唯一临时文件、rename 替换、有限重试、失败清理与原始错误重抛。

## Invariants
不 unlink 目标文件；仅对 `EPERM`/`EACCES`/`EBUSY` 重试；失败时清理临时文件。