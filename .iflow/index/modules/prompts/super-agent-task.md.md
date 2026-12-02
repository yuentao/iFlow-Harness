## Responsibility
隔离工作树中子会话独立执行任务的提示词模板。

## Coupled files
无直接引用的仓库源码文件（输入摘要末尾有截断）。

## Contract
提供 {{title}}、{{task}}、{{attachments}}、{{isolation}}、{{retry}} 占位符与执行规范。

## Invariants
仅在自身工作目录操作；禁止向主工作区链接或复制 node_modules；禁用破坏性 git 命令。