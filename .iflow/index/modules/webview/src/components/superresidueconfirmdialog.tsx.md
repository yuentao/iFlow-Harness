# SuperResidueConfirmDialog.tsx

## Responsibility
新建会话前 Super Agent 残留清空的二次确认框，文案由宿主 `vscode.l10n.t` 组装后随消息下发。

## Coupled files
- `webview/src/store.ts`
- `webview/src/components/ui.tsx`

## Contract
导出 `SuperResidueConfirmDialog`。无 `superResidueConfirm` 请求时返回 null；确认/取消分别调用 `respondSuperResidueConfirm(true/false)`。

## Invariants
不新增 i18n key、不改写警示文案。`ConfirmDialog` 自身 portal 到 document.body。store 先同步清空展示态再回传，同一请求只回答一次。
