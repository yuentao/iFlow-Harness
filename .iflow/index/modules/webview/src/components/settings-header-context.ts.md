## Responsibility
设置页 shell 向 section 传递上下文头部 setter 的 React context。

## Coupled files
`webview/src/components/settings-types` 提供 `SectionHeaderSetter`。

## Contract
导出 `SettingsHeaderContext` 与 `useSettingsHeader`；默认 no-op 保持独立渲染。

## Invariants
`useSettingsHeader` 优先显式 override，其次取 context。