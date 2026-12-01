## Responsibility
校验 init-index 与 init-index-incremental 提示词契约：根结构、@ 指针、symbols/deps 宿主生成。
## Coupled files
prompts/index.js；test/init-index-prompt-contract.test.ts。
## Contract
loadPrompt 读取两份提示词；断言根标题、模块/分组二级标题、@ 指针、禁止裸源码路径、禁止模型输出 symbols/deps。
## Invariants
检查旧 symbols/deps 覆盖要求已移除；JSON 示例只保留宿主所有权键。