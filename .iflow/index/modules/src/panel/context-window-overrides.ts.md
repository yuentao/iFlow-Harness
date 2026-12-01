## Responsibility
宿主侧读写并广播 iflow.contextWindowOverrides 结构化覆写表。
## Coupled files
依赖 shared/context-window.ts、shared/context-window-overrides.ts、shared/messages.ts。
## Contract
导出 ContextWindowOverridesHost、postContextWindowOverrides、saveContextWindowOverrides。
## Invariants
写盘复用 host.writeUserSetting；写后回推 webview；内建窗口解析走 resolveContextWindowWithSource。