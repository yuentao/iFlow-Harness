## Responsibility
渲染工具差异视图；支持行虚拟化、上下文折叠、hunk 保留/回退与编辑操作。
## Coupled files
无已确认的同批文件耦合；依赖由导入声明给出。
## Contract
导出 DiffView；内部缓存 DiffAlignment，限制 DIFF_CACHE_LIMIT，并计算 rows/windows。
## Invariants
仅 oldText/newText 均存在时可编辑；初始渲染 INITIAL_RENDER_ROWS；DOM 行上限 MAX_DOM_ROWS。