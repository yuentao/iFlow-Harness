## Responsibility
处理编辑工具块的 diff、文件定位、回退与按 hunk 保留/回退。

## Coupled files
未从摘录确认精确耦合路径。

## Contract
导出 ToolDiffServiceDeps 与 ToolDiffService，覆盖 diff 展示、文件定位和回退入口。

## Invariants
回退按 hunk 重放；文件候选去重并限制目录遍历；快照与工具参数从 deps 读取。