# webview/src/main.tsx

## Responsibility
面板页面入口：创建 React root 挂载 App，安装宿主消息监听与全局滚动、快捷键行为。

## Coupled files
webview/src/App、webview/src/components/ErrorBoundary、webview/src/store、webview/src/styles.css

## Contract
调用 setupHostListener() 一次并保留其返回的 disposer；内部 RootBoundary 用 ErrorBoundary variant="page" 包裹 children，resetKey 取 useChat 的 state。

## Invariants
仅用 useChat 订阅 state 供 resetKey；滚动 capture 监听只在实际切换时写 `scrolling` class；输入框、文本域或 contentEditable 内不拦截 Ctrl/Cmd+A。
