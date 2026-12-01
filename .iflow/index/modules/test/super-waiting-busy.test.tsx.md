## Responsibility
测试顶栏状态 chip 在 `superWaiting` 下的语义。

## Coupled files

## Contract
覆盖等待期禁用「新会话」且不重复显示忙碌 chip。

## Invariants
`superWaiting` 不改 `status`；等待期禁止新建会话；忙碌信号只在转录底部 pill。