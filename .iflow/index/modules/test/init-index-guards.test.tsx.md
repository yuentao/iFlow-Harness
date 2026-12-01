# test/init-index-guards.test.tsx

## Responsibility
验证 /init 进行中（initIndexRunning=true）时新建会话、切换会话与发送消息全部禁用，结束后恢复。

## Coupled files

## Contract
handleUiMessage 处理 initIndexProgress 投影 initIndexRunning；按钮与 Alt+←/→/N、回车均被禁用。

## Invariants
mock webview/src/components/ui 的 Dropdown 与 fuzzyScore；每个用例前重置 store 状态。
