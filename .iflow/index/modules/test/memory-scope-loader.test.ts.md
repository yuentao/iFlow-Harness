## Responsibility
验证 memory-scope-loader.cjs 的锚点注册、schema、作用域选择与环境开关。
## Coupled files
耦合 vendor/iflow-fork/bundle/memory-scope-loader.cjs、vendor/iflow-fork/bundle/iflow.js；使用 vitest 与 node:module。
## Contract
覆盖 create、execute、shouldConfirmExecute、MEMORY_MARKER、DEFAULT_CONTEXT_FILE、ENV_SWITCH。
## Invariants
IFLOW_MEMORY_SCOPE=0 回退上游；缺失上游写入器时 create 返回空；拒绝 `..` 与绝对路径。