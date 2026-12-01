## Responsibility
验证远程接管时 webview 顶栏控件的冻结行为。
## Coupled files
webview/src/App
shared/messages
shared/super-agent
## Contract
渲染 App 并查询按钮标签，检查接管态与非接管态下顶栏控件可用性。
## Invariants
接管时会话切换、Focus、新会话、设置、子会话看板禁用；状态 chip 保留可见。