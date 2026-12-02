## Responsibility
验证恢复历史会话期间顶栏「新会话」按钮可点；其余忙碌态仍禁用。

## Coupled files

## Contract
`@vitest-environment jsdom`。mock `store`/`i18n`，用 `holder.state` 逐帧替换会话视图；渲染 `App` 后查找 `newSessionButton()`。

## Invariants
