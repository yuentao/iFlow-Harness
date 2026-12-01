## Responsibility
验证运行中回合仅显示一个指示器，倒计时并入生成中 pill。

## Coupled files
无直接耦合文件；渲染 MessageList 并模拟 store 与 i18n。

## Contract
覆盖 pickStreamingNotice、MessageList、ToastItem、initialSessionState。

## Invariants
流式时倒计时提示只出现在 pill；空闲时出现在底部 toast 栈；操作按钮可触发 toastAction。