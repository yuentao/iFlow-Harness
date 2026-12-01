## Responsibility
回归 SuperDirectiveCard 的委派围栏渲染、任务卡、折叠展开、非法与未闭合块、Markdown 子块。
## Coupled files
摘录未给出导入路径；涉及 SuperDirectiveCard、splitSuperDirectiveSegments、ToolBlock。
## Contract
渲染 directive/thought/segment；断言任务卡、data-testid、折叠预览、代码与列表子块。
## Invariants
未闭合或非法围栏不丢内容；合法块正常解析；折叠态按字符预算截断。