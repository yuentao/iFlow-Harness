## Responsibility
定位被编辑文件，计算编辑 diff，回退选中 hunks，并为工具块提供 diff/回退 UI。

## Coupled files
依赖 shared/hunks、shared/turn-changes、shared/messages 与 acp/jsonrpc（摘录导入）。

## Contract
导出 ToolDiffService 与依赖接口；处理候选定位、探针、hunk 回放、回退、临时旧文件与 diff 展示。

## Invariants
跳过 node_modules/.git/dist/out/build/coverage/.iflow/.vscode；回退前校验链式编辑；临时文件写入 os.tmpdir。