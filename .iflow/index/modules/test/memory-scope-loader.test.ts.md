## Responsibility
校验 memory-scope-loader.cjs MOD 的锚点、schema、目标选择与开关。
## Coupled files
vendor/iflow-fork/bundle/memory-scope-loader.cjs; vendor/iflow-fork/bundle/iflow.js
## Contract
覆盖 create、schema.scope、IFLOW_MEMORY_SCOPE=0、settings.json 缺失回退。
## Invariants
恢复 IFLOW_HOME 与 IFLOW_MEMORY_SCOPE；断言锚点唯一；拒绝 `..` 与绝对路径。