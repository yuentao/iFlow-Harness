# settings-header-context.ts

## Responsibility
Shell → section 的上下文 header setter 通道，避免逐层下钻 `onHeader`。

## Coupled files
- `webview/src/components/settings-types.ts`

## Contract
导出 `SettingsHeaderContext`（默认 no-op setter）与 `useSettingsHeader(override?)`；返回值优先取显式 override，其次取上下文。

## Invariants
默认 no-op 保证 section 可在单测 / 预览中独立渲染。override 可选，直接渲染 section 行为不变。
