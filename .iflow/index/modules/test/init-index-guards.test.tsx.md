## Responsibility
验证 initIndexRunning 时禁用新会话、切换会话和发送消息，结束后恢复。
## Coupled files
webview/src/App；webview/src/components/Composer；webview/src/store/handlers/ui；webview/src/store/handlers/context；shared/messages；test/helpers/store-mock。
## Contract
mock store、i18n 与 ui；投递 initIndexProgress；断言按钮与回车禁用及恢复。
## Invariants
使用 jsdom；initIndexRunning 由宿主进度投影；Alt 快捷键路径也覆盖。