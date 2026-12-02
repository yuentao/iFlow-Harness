## Responsibility
验证远端接管态下 webview 顶栏控件冻结与非接管态恢复可用。

## Coupled files
`webview/src/App.tsx`
`shared/messages.ts`
`shared/super-agent.ts`

## Contract
接管态禁用会话切换、Focus、新会话、设置、子会话看板控件。纯展示状态 chip 保留可见。非接管态控件照常可用。

## Invariants
mock `webview/src/store` 与 `webview/src/i18n`。jsdom 环境。
