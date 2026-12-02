## Responsibility
验证上下文接近上限时弹出带 action 的 warning toast 及忽略行为。

## Coupled files
`src/panel/panel.ts`, `test/vscode-stub.ts`

## Contract
以 `getUsageContext` 构造高占用，断言 toast message `上下文接近上限，建议压缩` 与 actionId。

## Invariants
warning 只发一次；dismiss 后不再重复提示。
