## Responsibility
验证压缩命令触发 prompt 结构与压缩期间 busy/超时行为。

## Coupled files
`src/panel/panel.ts`, `shared/messages.ts`, `test/vscode-stub.ts`

## Contract
通过 `promptWithRetry` 捕获 prompt 块；`ContextRefUi` 断言上下文引用块位置。

## Invariants
压缩中标志被观察到；超时参数按调用传入。
