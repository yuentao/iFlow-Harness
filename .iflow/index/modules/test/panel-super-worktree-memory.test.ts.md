## Responsibility
验证 super worktree 落点解析：外部兄弟目录优先，不安全时回退全局目录 per-repo 子树，且祖先链不含记忆文件以免双份注入。

## Coupled files
- src/panel/worktree.ts

## Contract
纯路径计算加 exists 探针桩，覆盖 resolveSuperWorktreeRoot、homeSuperWorktreeRoot、superWorktreeRoots、probeGitRepo 等导出。

## Invariants
回退落点不在主仓内；CLI 遍历到全局目录即终止，终止点以上文件不参与判定。
