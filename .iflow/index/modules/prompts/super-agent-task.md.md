## Responsibility
子会话任务简报模板。向被委派的子代理提供任务标题、描述、附件与执行上下文。

## Coupled files
无：摘录未给出耦合路径。

## Contract
占位符 {{title}}、{{task}}、{{attachments}}、{{attachmentFailures}}、{{isolation}}、{{retry}}。宿主可在任务描述下追加 wave/依赖纯文本块。

## Invariants
只在自己的工作目录内读写。禁止在主工作区执行破坏性 git 命令。仅当简报明确授权时才可合并。
