## Responsibility
验证顶栏忙碌 chip 按 initializingReason 显示对应文案；缺失 reason 回退新建会话文案。
## Coupled files
webview/src/App；shared/messages；test/helpers/store-mock。
## Contract
mock store 与 i18n；以 SessionState 渲染 App；断言 busyText 对应各 InitializingReason。
## Invariants
使用 jsdom；旧宿主/mock 缺失 reason 时保留回退文案。