## Responsibility
覆盖多仓库协作的 Composer 根选择器：多选 chip 与写回。

## Coupled files
`webview/src/components/Composer`, `webview/src/store`, `webview/src/i18n`, `test/helpers/store-mock`, `shared/messages`。

## Contract
stateWithRoots 注入 workspaceRoots（ROOT_A/ROOT_B）；按 aria-pressed 与 chip 标签定位。

## Invariants
多根时才出现；点击写回 setSessionRoots；至少保留一个根；pendingChange 提示「新会话生效」。