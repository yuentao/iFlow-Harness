## Responsibility
负责 `iflow.contextWindowOverrides` 设置在宿主侧的读取、归一化写入与向 webview 广播。

## Coupled files
依赖 `shared/messages.ts`；由 `src/panel/panel.ts` 注入 `ContextWindowOverridesHost` 接口。

## Contract
导出 `ContextWindowOverridesHost`、`postContextWindowOverrides`、`saveContextWindowOverrides`。

## Invariants
复用 `writeUserSetting` 写 Global 设置并回推 webview；内建窗口建议值只读 `builtin-table` 来源。