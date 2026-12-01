## Responsibility
验证 SuperDirectiveCard 对委派围栏的解析与渲染。覆盖任务卡、折叠展开、代码块与非法块提示。
## Coupled files
依赖 SuperDirectiveCard 组件与 splitSuperDirectiveSegments 解析函数。
## Contract
围栏内 JSON 解析为任务卡。任务书正文支持折叠预览与展开。非法或漏收栏显示提示。
## Invariants
漏收栏不能吞后续代码。折叠按字符预算截断。未知语言不当作委派围栏。