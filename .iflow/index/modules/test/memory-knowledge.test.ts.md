## Responsibility
单元测试 `src/memory/knowledge.js` 的托管区块、工作区摘要、提示词构建与增量源比对。

## Coupled files
`src/memory/knowledge.js`

## Contract
覆盖 `setManagedKnowledgeBlock`、`readManagedKnowledgeImports`、`buildWorkspaceDigest`、`buildKnowledgePrompt`、`buildIncrementalKnowledgePrompt`、`buildKnowledgeSources`、`diffKnowledgeSources`、`hasKnowledgeChanges`、`sanitizeGeneratedMarkdown`、`parseKnowledgeManifest`、`MANAGED_START`、`MANAGED_END`。

## Invariants
更换托管区块时区块标记只出现一次。导入去重且忽略非导入行。超长生成内容被截断。