# test/composer-workspace-roots.test.tsx

## Responsibility
多根工作区 Composer 根选择器测试：多根才出现、ToggleChip 多选、写回 `setSessionRoots`、至少保留一个根、`pendingChange` 提示新会话生效。

## Coupled files
`webview/src/components/Composer.tsx`、`shared/messages.ts`、`test/helpers/store-mock.ts`

## Contract
`stateWithRoots(patch)` 在 `initialSessionState` 上叠加 `workspaceRoots`；通过 `button[aria-pressed]` 断言选中态。

## Invariants
缺失时补 `ResizeObserver`、`scrollIntoView`、`IS_REACT_ACT_ENVIRONMENT`。
