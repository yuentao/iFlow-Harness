## Responsibility
单元测试 `src/memory/discovery.js` 的记忆文件发现顺序、作用域、角色与注入标记。

## Coupled files
`src/memory/discovery.js`

## Contract
覆盖 `discoverMemoryFiles`：global、项目祖先、递归匹配与 legacy 的排序。断言 role 为 primary/additional/legacy/hierarchy 与 injected、editable 标志。

## Invariants
每个用例建临时目录并在 afterEach 清理。路径断言用 `/` 分隔符。