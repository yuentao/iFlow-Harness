## Responsibility
探针脚本：在同一 ACP 客户端上比较串行与并发执行 session/new 和 session/load 的耗时与安全性。

## Coupled files
无已验证的同批依赖；仅依赖 node 内置模块。

## Contract
IFLOW_CLI_ENTRY 指定 CLI bundle；IFLOW_PROBE_CWD 指定工作目录；IFLOW_PROBE_SKIP_PROMPT=1 跳过模型调用；失败计数非零。

## Invariants
加载会话必须回报自身 sessionId；二次 load 仍可用；并发阶段 session/update 不得串到其它会话。
