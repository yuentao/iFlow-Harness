## Responsibility
镜像宿主扩展设置，提供设置更新与 UI 缩放应用。

## Coupled files
- webview/src/store/runtime.ts
- webview/src/store/types.ts

## Contract
导出 SettingsSlice 与 createSettingsSlice；updateHostSetting 合并补丁并发送 setHostSettings；维护 contextWindowOverridesView、modelMetadata。

## Invariants
VSCode 配置为真源；乐观更新后 applyUiScale；super profile 指针变化清空 superProfileModelsView。