## Responsibility
验证底部输入区远程接续开关及接管态冻结范围。
## Coupled files
webview/src/components/Composer
webview/src/components/MessageList
shared/messages
shared/super-agent
## Contract
仅在 qqSettings.enabled 时渲染开关；点击发 qqTakeover start/stop；断言输入、审批、提问冻结。
## Invariants
开关本身仍可关闭；MessageList 转录区保持可滚动只读，不被冻结。