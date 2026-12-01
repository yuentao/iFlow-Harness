## Responsibility
渲染输入区工具栏：模型菜单、思考等级、发送/停止、附件与效率模式等控件。
## Coupled files
引用 webview/src/components/ComposerUsageChip.tsx（同批新增）；依赖由导入声明给出。
## Contract
导出 ComposerToolbarProps、ComposerToolbar；props 含 models、currentModelId、thinkLevel、send。
## Invariants
MODEL_SEARCH_MIN 控制模型搜索行；THINK_LEVELS 含 auto/fast/balanced/deep；thinkUnsupported 阻止非 auto。