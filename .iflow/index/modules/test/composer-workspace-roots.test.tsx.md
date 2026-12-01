## Responsibility
验证多根工作区的 Composer 根选择器：多选 ToggleChip、写回 setSessionRoots、至少保留一个根。

## Coupled files
webview/src/components/Composer、shared/messages。

## Contract
stateWithRoots 注入 workspaceRoots；断言 aria-pressed 与 setSessionRoots 调用。

## Invariants
至少保留一个根；pendingChange 时提示新会话生效；多根工作区才显示选择器。