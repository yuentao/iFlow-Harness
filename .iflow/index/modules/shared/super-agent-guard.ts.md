## Responsibility
对子代理 shell/工具调用/文件写入做纯分类，返回 allow/deny 与原因。

## Coupled files
未从摘录确认其他文件。

## Contract
导出 `classifyChildShellCommand`、`classifyChildToolCall`、`classifyChildFileWrite` 与 `pickChildPermissionOption`。

## Invariants
安装、删除、链接、破坏性 git、受保护路径等触发 deny；分类无 I/O。