## Responsibility
super-agent 宿主：派发、残留确认与清理、归档指纹、重试与自动回合优先级。

## Coupled files
回调面由 SuperAgentHostCallbacks 注入；摘录未给出批次内其他文件的仓库路径。

## Contract
导出 SuperAgentHost、SuperAgentHostCallbacks、SuperDispatchResult、SuperMergeDispatchResult、dispatchOutcome。

## Invariants
归档报告上限 480 字符；spawn 实时模型超时 4 秒；计划复用窗口 60 秒。