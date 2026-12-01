## Responsibility
测试 ProfileSwitchCard 的取消、保持当前会话、开启新会话按钮行为。

## Coupled files
webview/src/components/ProfileSwitchCard、webview/src/store、webview/src/i18n、test/helpers/store-mock。

## Contract
取消切换调用 clearPending 并发送 keepSession:null；保持/新会话分别发送 true/false。

## Invariants
使用 jsdom、React createRoot、vi.mock；每个用例重置 send 与 clearPending mock。