## Responsibility
webview 顶栏接管态冻结的 jsdom 测试：远端接管时禁用会话/配置/视图变更控件，保留状态 chip。
## Coupled files
`../webview/src/App`、`../shared/messages`、`../webview/src/store`；mock `../webview/src/i18n`。
## Contract
渲染 `App` 并定位「超流体看板」等按钮；验证会话切换、Focus、新会话、设置、子会话看板在接管态禁用。
## Invariants
非接管态控件照常可用；接管态纯展示状态 chip 仍可见；冻结控件位于锁定祖先内。