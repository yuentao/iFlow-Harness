## iFlow Added Memories
- 本仓库以 `prompts/` 作为提示词唯一真源；新增提示词模板需在 `prompts/index.ts` 注册，机器注入模板应标记为不进入用户可见白名单。
- 提示词文档中重复约束应只保留一处权威定义，其余改为交叉引用，避免多处漂移。
- 本仓库发布分支使用连字符命名 `release-X.Y.Z`，不要用 `release/X.Y.Z`；后者会与已存在的 `release` 分支产生 git ref 目录/文件冲突，导致无法创建分支。
- 本仓库发布版本时需同步更新 CHANGELOG.md 顶部版本条目、package.json 的 version，以及 package-lock.json 中本包的两处 version（顶层与 packages[""].version），并用 scripts/read-changelog.mjs 校验输出含 version 且 notes 非空。
- 异步 DOM/FileReader 相关测试不要依赖固定 sleep 等待回调，改用确定性轮询等待目标元素/状态，避免 macOS 等环境下的时序 flake。
