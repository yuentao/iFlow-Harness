## Responsibility
UI kit 控件物种守卫：扫描 `webview/src` 源码与 `styles.css`，禁止原生表单控件与主题外颜色类。

## Coupled files
- `webview/src/components/ui.tsx`
- `webview/src/components/Composer.tsx`
- `webview/src/components/ApprovalCard.tsx`
- `webview/src/components/SettingsModal.tsx`
- `webview/src/styles.css`

## Contract
`codeOnly` 去注释后按行匹配；白名单仅放行 `ui.tsx` 与 `Composer.tsx`；另有下拉菜单、`TextInput`、`ModalShell`、密码显隐等组件的 jsdom 行为断言。

## Invariants
主题颜色集合外的前缀类（`bg-`、`text-`、`border-` 等）报违规；`resize-*` 仅在两个白名单文件中允许；`--border` 亮度受控。