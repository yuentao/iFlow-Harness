## Responsibility
提供 OpenAI 兼容服务商的引导预设列表及按 baseUrl 匹配预设的纯数据与函数。

## Coupled files
大纲导入同目录 URL 归一化模块（未完整展示路径）。

## Contract
导出 ProviderPreset 接口、PROVIDER_PRESETS 只读数组及 matchProviderPreset 函数。

## Invariants
零 VSCode 依赖；仅作表单快捷填充而非白名单限制；brand label 跨语言保持不变。