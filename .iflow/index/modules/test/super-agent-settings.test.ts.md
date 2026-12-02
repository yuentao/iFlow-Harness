## Responsibility
对账 Super Agent 重试设置的三层一致性：manifest 声明、NLS 占位与设置页 UI。

## Coupled files
`package.json`、`package.nls.json`、`package.nls.zh-cn.json`、`webview/src/components/SettingsModal`、`test/helpers/store-mock`。

## Contract
读取 package.json 与两个 NLS 文件；jsdom 渲染 SettingsModal，断言输入框、单选组与开关。

## Invariants
两个 NLS 文件键集合必须一致；新增设置需声明到实现对账；store mock 覆盖 ChatStore 完整表面。