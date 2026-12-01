## Responsibility
对 SettingsModal 的 9 个 tab 做挂载与切换 smoke，暴露 store mock 缺成员。

## Coupled files
`webview/src/components/SettingsModal`、`webview/src/store`、`shared/messages`、`test/helpers/store-mock`。

## Contract
使用共享工厂建完整 ChatStore mock；断言 tab 可切、panel 非空、超流体页调用模型列表 action。

## Invariants
新增 store 订阅时 mock 必须提供成员；否则挂载即 TypeError。