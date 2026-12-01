## Responsibility
验证恢复进行中顶栏“新会话”按钮可点，其余忙碌态仍禁用。

## Coupled files

## Contract
jsdom 环境；mock store 与 i18n；渲染 App 后断言按钮可用性与 tooltip。

## Invariants
恢复中按钮必须可点；生成中、创建新会话、切换会话、等待子会话汇报仍禁用。