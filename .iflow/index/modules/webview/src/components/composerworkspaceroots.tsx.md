# webview/src/components/ComposerWorkspaceRoots.tsx

## Responsibility
多仓库工作区的目标根选择器。仅当根数量大于 1 时渲染。点击切换选中根，并把选择回写宿主。

## Coupled files
组合 `Chip`、`ToggleChip`（./ui）与 `FolderTree`（lucide-react）。类型 `SessionWorkspaceRootsUi`、`WebviewToHost` 来自 shared/messages，文案走 `t`。

## Contract
导出 `ComposerWorkspaceRootsProps`（workspaceRoots: SessionWorkspaceRootsUi | null；send）与组件 `ComposerWorkspaceRoots`。无根或单根时返回 null。

## Invariants
至少保留一个选中根，取消最后一个根时不发送。选择以 `setSessionRoots` 消息回写宿主。变更只对新建会话生效，用 Chip 提示「新会话生效」。