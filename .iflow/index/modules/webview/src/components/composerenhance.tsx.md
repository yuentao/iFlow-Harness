## Responsibility
提供 Enhance Prompt 钩子，发送增强请求并在回复时回填或取消。
## Coupled files
未在摘录中确认直接耦合的已变更文件。
## Contract
导出 useComposerEnhance；返回 enhancing、enhanceOriginal、enhance、cancelInflight。
## Invariants
重复点击取消在途请求；用户编辑后丢弃迟到回复。