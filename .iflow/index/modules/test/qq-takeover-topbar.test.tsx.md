## Responsibility
验证接管态下 webview 顶栏控件冻结；会话切换、Focus、新会话、设置、子会话看板禁用。
## Coupled files
webview/src/App、shared/messages、shared/super-agent。
## Contract
mock webview/src/store 与 webview/src/i18n；渲染 App 并检查按钮 disabled。
## Invariants
非接管态控件可用；纯展示状态 chip 保留。