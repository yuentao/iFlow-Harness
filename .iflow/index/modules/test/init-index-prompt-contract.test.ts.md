# test/init-index-prompt-contract.test.ts

## Responsibility
校验 init-index 与 init-index-incremental 提示词的 root 结构与 @.iflow/index 指针契约。

## Coupled files

## Contract
断言含 # 项目索引、## 模块、## 分组与四类 @.iflow/index 指针，并禁止裸源码路径作为指针。

## Invariants
断言提示词声明 symbols/deps 由 host 生成且不得输出；旧的 model-owned 措辞不得出现。
