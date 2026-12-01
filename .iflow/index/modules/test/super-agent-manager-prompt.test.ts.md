## Responsibility
覆盖 buildTaskPrompt 与 prompts/index.js 加载。覆盖目录附件、turbo 与 steady 仓库提示词。

## Coupled files

## Contract
验证 buildTaskPrompt 包含标题、任务与目录附件。验证 turbo 仓库提示词。验证 steady 仓库提示词。

## Invariants
目录附件路径原样进入提示词。提示词由 loadPrompt 读取。仓库类型影响提示词选择。