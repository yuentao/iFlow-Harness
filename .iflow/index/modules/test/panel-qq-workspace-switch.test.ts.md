## Responsibility
QQ 通道工作区切换回归：根变化时重建通道，旧连接 close、新连接按新工作区重解析配置。

## Coupled files
依赖 `src/panel/panel.js` 的 ChatPanel 与 PanelServices、`src/panel/qqbot-host.js` 的 QQBOT_APP_ID_SECRET_KEY、`src/qq/config.js` 的 QQ_SECRET_KEYS、`test/vscode-stub.js` 的文件夹事件钩子。

## Contract
用 setWorkspaceFolders 与 fireWorkspaceFoldersChanged 驱动文件夹变化，经 qqbotDeps.adapterFactory 记录 adapter 建连与 close 次数。

## Invariants
根未变时不重建连接；未启用时打开文件夹按新工作区读设置并自动启动；旧根与新根取自 test 目录。