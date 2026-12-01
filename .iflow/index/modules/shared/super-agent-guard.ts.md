## Responsibility
分类子代理/子会话的 shell、工具调用与文件写入风险。

## Coupled files
摘录未显示外部文件依赖。

## Contract
导出 `classifyChildShellCommand`、`classifyChildToolCall`、`classifyChildFileWrite`、`pickChildPermissionOption`。

## Invariants
拒绝安装、链接、破坏性 git、主工作区安装/删除等高风险子操作。