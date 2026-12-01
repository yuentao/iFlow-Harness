# test/initializing-chip-label.test.tsx

## Responsibility
断言顶栏忙碌 chip 按 initializingReason 渲染对应文案，缺失 reason 时回退到新建会话说法。

## Coupled files

## Contract
holder 逐帧替换整份会话视图；useChat 选择器直接读取 live 状态。

## Invariants
覆盖新建会话、删除会话、删除消息、回滚对话、恢复会话五种 initializingReason。
