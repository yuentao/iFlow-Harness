## Responsibility
固定顶栏状态 chip 语义：superWaiting 不挂重复忙碌 chip，但必须禁用「新会话」。

## Coupled files
webview App、messages 类型、react、vitest；mock store 与 i18n。

## Contract
覆盖 idle 与 superWaiting 下顶栏按钮、停止与委派行为。

## Invariants
等待子会话汇报期间新建会话被禁用；忙碌信号只由转录底部 pill 与看板计数承担。