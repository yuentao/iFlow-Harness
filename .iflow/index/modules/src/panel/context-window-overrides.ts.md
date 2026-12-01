## Responsibility
iflow.contextWindowOverrides 的宿主侧读写与广播。服务设置页结构化编辑器。

## Coupled files
- src/panel/panel.ts

## Contract
导出 ContextWindowOverridesHost、postContextWindowOverrides、saveContextWindowOverrides。复用 host.writeUserSetting 与 postToWebview。

## Invariants
写盘复用面板设置通道。保存后回推生效值。建议值走 resolveContextWindowWithSource。