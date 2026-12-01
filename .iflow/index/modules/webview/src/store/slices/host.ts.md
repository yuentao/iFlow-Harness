## Responsibility
定义 HostSlice 传输/调度契约，暴露 applyHostMessage 与 send。

## Coupled files

## Contract
applyHostMessage 接收 HostToWebview；send 接收 WebviewToHost；实现留在根 store。

## Invariants
send 防抖；applyHostMessage 是唯一入口调度器。