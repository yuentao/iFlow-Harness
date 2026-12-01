## Responsibility
验证 remoteTakeover=true 时 Composer 用 CSS 过渡收缩为仅“关闭接续”按钮。
## Coupled files
webview/src/components/Composer；webview/src/store；webview/src/i18n；webview/src/components/ui；shared/messages。
## Contract
mock useChat、i18n 与 ui，渲染 Composer，断言 max-height/opacity 类、textarea 与按钮状态。
## Invariants
收缩不卸载 DOM；只保留关闭接续出口；审批/提问卡冻结由其它测试覆盖。