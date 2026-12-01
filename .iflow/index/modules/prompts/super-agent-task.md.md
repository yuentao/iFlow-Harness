## Responsibility
子会话（委派子代理）任务简报模板：注入任务标题、描述、附件、隔离与重试信息，并约束只在自身工作目录内操作。

## Coupled files
输入未确认直接引用的仓库文件；占位符 {{title}}、{{task}}、{{attachments}}、{{isolation}}、{{retry}}。

## Contract
子会话只完成单一独立任务；不再派发子会话，不操作主会话的看板/合并/重试通道；用任务描述的语言作答。

## Invariants
禁止对主工作区执行破坏性 git 命令；禁止链接或复制主工作区 node_modules；检查结果必须如实报告。