## Responsibility
QQ 通道工作区切换回归：验证文件夹变化时按新根重建连接、重新解析配置、根未变不重建。

## Coupled files
`src/panel/panel.ts` — 被测 ChatPanel。
`src/panel/qqbot-host.ts` — QQBOT_APP_ID_SECRET_KEY。
`src/qq/config.ts` — QQ_SECRET_KEYS。
`src/qq/settings-host.ts` — QqSettingsIo。
`test/vscode-stub.ts` — 工作区文件夹事件钩子。

## Contract
adapter 由 qqbotDeps.adapterFactory 逐个注入并记录。文件夹变化经 fireWorkspaceFoldersChanged 驱动。

## Invariants
根变化时旧连接 close 后建新连接且恰好一次。未启用时打开文件夹会重读设置并自动启动。不联网、不 spawn。
