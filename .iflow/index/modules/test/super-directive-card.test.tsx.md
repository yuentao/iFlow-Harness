## Responsibility
回归测试 SuperDirectiveCard 对 ```super-agent 指令的分段、渲染与交互。
## Coupled files
提纲未给出导入路径；测试使用 SuperDirectiveCard 与 splitSuperDirectiveSegments。
## Contract
无导出；覆盖 splitSuperDirectiveSegments、任务卡、折叠/展开、salvaged 与非法块。
## Invariants
未闭合或缩进围栏不吞后续文本；合法任务按顺序渲染；未知语言不生成指令卡。