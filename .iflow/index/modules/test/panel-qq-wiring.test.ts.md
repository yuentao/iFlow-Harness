## Responsibility
QQ 通道面板接线单测：停止流程、配置动作、健康判断、任务投影截断与设置变更同步。

## Coupled files
依赖 `src/panel/panel.js` 的 ChatPanel、capQqTaskProjection、isQqHealthHealthy、`src/qq/config.js` 的 QqConfig、`src/qq/settings-host.js` 的 QqSettingsIo、`test/vscode-stub.js`。

## Contract
经 handleWebviewMessage 驱动 qqConfigAction 等消息；makeIo 假实现记录 settings 写入；断言 toast 与 pushSnapshot 调用。

## Invariants
注入 vscode-stub 的 ExtensionContext；不联网、不 spawn；每个用例独立临时 storageDir。