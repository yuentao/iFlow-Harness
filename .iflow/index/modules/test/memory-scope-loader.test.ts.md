## Responsibility
memory-scope MOD 加载器 `memory-scope-loader.cjs` 的护栏测试。

## Coupled files
`vendor/iflow-fork/bundle/memory-scope-loader.cjs`, `vendor/iflow-fork/bundle/iflow.js`

## Contract
经 `createRequire` 加载 loader；断言 `create`、schema 的 `fact`/`scope`、global/project 目标选择与 `IFLOW_MEMORY_SCOPE=0` 回退。

## Invariants
逐用例保存并还原 `IFLOW_HOME` 与 `IFLOW_MEMORY_SCOPE`。临时目录用 `rmSync` 清理。
