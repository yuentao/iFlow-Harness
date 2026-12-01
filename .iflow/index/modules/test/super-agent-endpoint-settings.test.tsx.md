## Responsibility
对账超流体独立指针 `iflow.superAgentProfile` / `iflow.superAgentModel` 的声明、双语占位与设置页 UI 实现。

## Coupled files
读取 `package.json`、`package.nls.json`、`package.nls.zh-cn.json`；渲染 `webview/src/components/SettingsModal`。

## Contract
覆盖 manifest 类型/默认值、NLS 键集合、两个下拉、`setHostSettings` 写回、模型列表实时拉取与错误展示。

## Invariants
空串走回退链；当前值不在候选时补占位；迟到回包按选择作废。