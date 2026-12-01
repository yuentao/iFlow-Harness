## Responsibility
模型输出清理测试：剥离 thinking/reasoning 块、提取 JSON 候选与规范化输出。

## Coupled files
shared/reasoning-salvage.js

## Contract
覆盖 stripThinkingBlocks 的配对与未闭合标记、大小写不敏感、CRLF 与中文保留，以及 extractJsonCandidate 多块提取。

## Invariants
无开始标记的孤立闭合标签不剥离；无块时仅去首尾空白。