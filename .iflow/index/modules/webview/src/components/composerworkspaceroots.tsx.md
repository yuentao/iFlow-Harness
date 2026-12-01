## Responsibility
渲染多仓库目标根选择器；仅在根数大于 1 时显示。
## Coupled files
无已确认的同批文件耦合；依赖由导入声明给出。
## Contract
导出 ComposerWorkspaceRootsProps、ComposerWorkspaceRoots；props 含 workspaceRoots、send。
## Invariants
roots 少于等于 1 返回 null；至少保留一个选中根；选择通过 setSessionRoots 发回宿主。