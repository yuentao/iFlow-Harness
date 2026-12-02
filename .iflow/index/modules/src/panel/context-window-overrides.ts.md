## Responsibility
`iflow.contextWindowOverrides` 的宿主侧读写与广播，服务设置页的结构化编辑器。

## Coupled files
解析走 `shared/context-window.js` 的 `resolveContextWindowWithSource`；规范化走 `shared/context-window-overrides.js`；消息类型来自 `shared/messages.js`。

## Contract
导出 `ContextWindowOverridesHost`、`postContextWindowOverrides`、`saveContextWindowOverrides`。写盘复用 `writeUserSetting` 通道。

## Invariants
建议值只读内建表；生效窗口由五档权威链决定，两者口径不同不可混用。宿主由 `panel.ts` 注入。