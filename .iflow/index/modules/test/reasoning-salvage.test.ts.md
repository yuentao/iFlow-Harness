## Responsibility
模型输出抢救工具单测：剥离 thinking/reasoning 块、抽取 JSON 候选、规范化模型输出。

## Coupled files
shared/reasoning-salvage.ts

## Contract
覆盖成对与未闭合标记、大小写不敏感、CRLF 与中文保留；未闭合标记丢弃其后全部内容。

## Invariants
无标记文本仅去首尾空白；孤立闭合标签不被剥离。
