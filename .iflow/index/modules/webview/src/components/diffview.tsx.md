## Responsibility
工具 diff 视图：对齐旧/新文本、折叠上下文、窗口化渲染，并支持 hunk 保留或回退。

## Coupled files
摘录未列出跨文件导入；依赖 `ToolDiffUi` 与 `DiffHunkUi` 类型。

## Contract
`DiffView` 接收 diff、`hunkActions`、`chrome`；可编辑时计算 hunks，`keep` 控制保留/回退。

## Invariants
初始渲染 800 行；DOM 行上限 1200；diff 对齐缓存上限 16；无 hunk 时窗口化渲染。