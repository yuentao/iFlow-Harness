## Responsibility
将 `initializing` 忙碌状态的原因映射为本地化文案。

## Coupled files
`webview/src/i18n.ts`、`shared/messages`。

## Contract
导出 `initializingLabel(reason)`；覆盖 `deleteSession`、`deleteMessage`、`rollback`、`restore`，默认返回新建会话文案。

## Invariants
默认分支对应新建会话；App 保留自己的本地副本，本次不改动该文件。
