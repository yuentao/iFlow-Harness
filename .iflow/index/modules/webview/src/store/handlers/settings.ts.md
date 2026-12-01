# webview/src/store/handlers/settings.ts

## Responsibility
处理宿主设置镜像、上下文窗口覆写与模型元数据生命周期。

## Coupled files
webview/src/store/runtime、webview/src/store/handlers/context

## Contract
handleSettingsMessage 处理 defaultWorkspacePicked、hostSettings、contextWindowOverrides、modelMetadataState。

## Invariants
主题一次性迁移：读到 localStorage 的 iflow-theme 后交给宿主并删除该键；localStorage 不可用时不抛出。
