# iFlow Harness for VSCode

**心流·驭光**（iFlow Harness）是一款 VS Code 扩展，把 AI 编程助手以图形化聊天面板的方式带进编辑器：流式对话与消息排队、子会话改动 Diff 查看、轮级对话回退、记忆与知识库、多子会话并行协作，一站式完成你的 AI 开发工作流。

![面板总览](docs/images/panel-light.png)

## 前置要求

- VS Code `^1.90.0`。
- 一个可用的 **OpenAI 兼容 API 端点**：`baseUrl` + `apiKey` + `modelName`（支持任何兼容 OpenAI 协议的服务商）。
- **无需单独安装 iFlow CLI**：执行体随扩展一起分发，开箱即用。

## 功能亮点

- **完整对话工作流**：流式输出、消息排队与打断发送（Steer）、可勾选的任务清单卡、交互式提问卡、超流体看板内的子代理实时进度。
- **透明可追溯的改动**：子会话的文件改动以带行号 Diff 呈现在超流体看板弹框中，轮级 Checkpoint 只回退对话，不动你的 `.git`。
- **长期记忆与知识库**：面板直接读写真正生效的记忆文件（`memories.md`），支持全局/项目作用域、面板内联编辑与记忆整理；项目知识库增量刷新。
- **多子会话并行（超流体）**：把可独立完成的任务拆给多个子会话并行处理，看板统一管理，完成后自动合并分支。
- **远程与扩展生态**：QQ 远程渠道（含三档权限策略与白名单）、MCP 服务器管理、技能/命令/子代理资产浏览、模型元数据补全。
- **精致界面**：深浅色主题、可调字号与密度、系统通知、长会话离屏渲染不卡顿。

## 安装

**方式一：从 Marketplace 安装（推荐）**

1. 在 VS Code 中打开扩展视图（`Ctrl/Cmd+Shift+X`）。
2. 搜索 `iFlow Harness`（发布者 `yuantao`）。
3. 点击「安装」。

**方式二：从 VSIX 安装**

1. 从发布页面下载 `.vsix` 安装包。
2. 在 VS Code 扩展视图右上角菜单选择「从 VSIX 安装…」，选中下载的文件。
3. 或使用命令行：`code --install-extension iflow-harness-<版本>.vsix`。

安装完成后，`Ctrl/Cmd+Shift+P` 中应能搜到 `iFlow` 系列命令，即表示扩展已就绪。

## 快速开始

1. **配置模型端点**：首次打开面板时按引导向导填写 API 配置——`baseUrl`（接口地址）、`apiKey`（密钥）、`modelName`（模型名）。密钥只保存在 VS Code SecretStorage 中。
2. **打开面板**：点击状态栏右侧的心流状态项、编辑器标签栏图标，或执行命令 `iFlow：打开聊天面板`。面板是独立编辑器标签页，宽度可自由拖拽。
3. **发送第一条消息**：在输入框输入需求并发送；生成过程中可继续输入排队，展开队列条可「立即发送」打断当前轮。Stop 按钮独立保留，只停止当前轮。
4. **查看改动与进度**：变更汇总卡列出本轮涉及的文件，点击可在编辑器打开；子会话的文件改动以带行号 Diff 呈现在超流体看板的「查看详情」弹框中（该弹框只展示 Diff，不提供 hunk 级操作）；超流体看板里可看子会话的实时转录与进度。

## 核心功能

### 流式对话与排队打断

- **是什么**：AI 的回复以流式方式逐字呈现，思考过程可折叠，Markdown（代码块语法高亮 + Mermaid 图表）完整渲染。
- **怎么用**：忙时输入进入队列（上限 10 条），不会派发成子会话；展开队列条可编辑取回、删除、上移/下移、「立即发送」（Steer，打断当前轮），也可一键清空。本轮失败会自动暂停队列，点「继续」按原顺序恢复发送。Stop 按钮独立保留，仅停止当前轮，不影响队列。
- **注意点**：消息操作支持重新生成、复制、「记住这条」；会话可搜索/切换/重命名/置顶/归档/删除，并在重启后自动恢复。

### 变更查看与子会话 Diff

- **是什么**：每轮结束有一张变更汇总卡，列出本轮涉及的文件与增删行数；子会话的文件改动以带行号的内联 Diff 呈现。
- **怎么用**：变更汇总卡点击文件可在 VS Code 中打开，或用「文件对比」并排查看差异；子会话的 Diff 与实时转录在超流体看板的「查看详情」弹框中查看——该弹框复用同一套 block 组件，**只展示 Diff，不提供逐 hunk 保留/回退操作**。
- **注意点**：主会话不直接执行文件工具，转录中不含工具/命令卡与子代理卡，也不含 Diff；新产生的文件改动来自超流体子会话，并在看板中查看。子会话免审批，执行类工具运行在本机真实 shell 中，详见「安全与信任边界」。

### 提问卡与任务清单卡

- **是什么**：内核发起交互或展示待办时的两种专用卡片。
- **怎么用**：提问卡支持单选/多选/自由文本，选项自带说明；任务清单卡把待办渲染成可勾选列表。
- **注意点**：提问卡有 5 分钟超时，超时按空答案继续，不会让 agent 永久阻塞；任务清单勾选只影响面板显示，不回写内核。

![提问卡（单选/多选）](docs/images/question-card.png)

### Checkpoint 对话回退

- **是什么**：每轮对话只记录一个轻量回退锚点（用户消息 id / 轮次 / 标签），不拍摄工作区文件快照，也不使用影子 Git 仓库。
- **怎么用**：每轮变更汇总卡底部有「回滚这一轮」入口，确认「回退对话」后删除这条消息及其之后的对话；编辑旧消息重发会直接截断旧轮并重发新文本。
- **注意点**：不会改动项目的 `.git`；`iflow.checkpoints` 是总开关，`iflow.checkpointMaxTurns` 控制每会话保留的锚点轮数（0 = 不限制）。

### 超流体（多子会话并行）

- **是什么**：主会话作为协调者，把可独立完成并验证的工作单元写成任务书，派发给多个超流体（子会话）并行处理。
- **怎么用**：顶栏「超流体」控件是看板入口，折叠时显示计数与待处理数，展开后逐行给出状态、分支与工作目录、汇报摘要，以及中断/合并/清理操作。每个超流体拥有独立进程、独立 API 配置与模型（可选）、独立 git worktree/分支，因此并行改同一项目也不会互相踩踏。展开某个超流体后，实时窗格用与主会话同一套 block 组件渲染子会话转录，可在其中看到子代理的步骤进度、嵌套层级、token 与耗时；主会话没有独立的子代理卡。
- **注意点**：采用单层拆解（子会话不再派发下级）。超流体默认免审批；完成后由宿主串行合并分支，合并前用 `git merge-tree` 预演，只有会覆盖你未提交改动或仓库正处于合并中途时才让路，绝不替你 commit/stash/撤销本地改动。可选 `merge` / `pr` / `manual` 三种带回方式。

![超流体看板](docs/images/super-agent-board.png)

![委派任务卡](docs/images/super-agent-delegation.png)

### QQ 远程渠道

- **是什么**：通过 QQ 远程向本机提交任务并接收结果。
- **怎么用**：启用后按 openid 白名单限定可提交的用户与群；工作区必须是当前工作区根，否则服务拒绝启动。
- **注意点**：三档远程策略——`readonly`（只读，写文件与执行命令被拒）、`supervised`（默认，工具调用需在 QQ 审批，4 分钟未响应按拒绝）、`trusted`（免审批，仅限完全掌控的账号与群）。并发任务数与每分钟接受数可限流，结果详细程度可选 `summary` / `standard` / `full`，完成后是否自动合并分支可配。白名单含身份标识，不建议提交到版本库。

### 记忆与知识库

- **是什么**：以层级方式加载记忆文件（primary + 祖先 + 递归），并维护项目知识索引。
- **怎么用**：版本 3.15.0 起，记忆统一存入专用的 `memories.md`（旧版记忆文件只展示不注入，并会自动迁移）。面板直接读写内核真正加载的记忆文件，可按事实条目增删、查看 token 成本与冲突检测；「记住这条」与编辑器右键「记住选中内容」可快捷添加。项目知识库扫描工作区生成 `.iflow/knowledge/index.md` + `manifest.json`，增量刷新只处理变化文件。
- **注意点**：记忆整理默认「只预览」不改文件，「执行」策略会先备份再改写。自动提取的记忆候选需你确认后才写盘。旧版记忆文件会自动迁移到 `memories.md`。

![记忆与知识库](docs/images/memory-knowledge.png)

### /init AI 项目索引

- **是什么**：在 `.iflow/index/` 下生成 **AI 优先、可索引**的项目文档集，作为模型进入项目时的路由图与共享事实底座。原有 `AGENTS.md` 流程照常执行，索引并行产出。
- **怎么用**：在会话中发送 `/init` 即可触发。产物按**文件粒度**生成（一个源文件一张模块卡），包含根索引 `root.md`、模块卡、符号索引 `symbols.md`、依赖边 `deps.md` 等；索引按**中心性排序**，便于优先命中关键模块；发生**范围漂移诊断**时如实标注未覆盖模块与原因；任意规模项目都能**分批生成**，避免一次性撑爆上下文。
- **注意点**：由 `iflow.initIndex.enabled` 控制开关，`iflow.initIndex.tokenBudget` 限制注入根索引的 token 上限（超出时按顶层目录对模块确定性分组降级，所有指针仍可达；模块卡按需加载不计入该上限）。生成失败会如实上报。索引内部交叉引用使用反引号纯文本路径，唯一 `@` 入口注入到 `AGENTS.md`。

![AI 项目索引](docs/images/init-index.png)

### MCP 配置管理

- **是什么**：管理模型上下文协议（MCP）服务器，扩展它们能使用的工具与数据。
- **怎么用**：目录卡片展示连接状态、工具 schema、提示词模板与失败原因；连接失败按 `spawn_failed` / `timeout` / `protocol_error` / `network_error` 给出可执行引导；模板目录按核心/浏览器/工作流分组并标注推荐项；表单化编辑器支持全局/项目双作用域，保存原子写回并可一键热重启。
- **注意点**：**MCP 仅供超流体（子会话）使用**，主会话进程不加载 MCP、也不把 MCP 声明计入上下文成本。

![MCP 目录与 CLI 资产](docs/images/mcp-catalog.png)

### 技能、命令与子代理资产

- **是什么**：浏览与管理技能、自定义命令与子代理资产。
- **怎么用**：资产卡片可视化展示列表与详情，支持编辑与按需求生成新资产，详情页可查看原始 TOML 内容。
- **注意点**：这些资产与 MCP 一样服务于 agent 的工作流，按需启用即可。

### 模型配置与元数据

- **是什么**：管理 API 配置并补全模型的能力信息。
- **怎么用**：API 配置支持多 Profile 热切换与重认证；模型列表实时查询当前端点的 `/models`（下拉模糊搜索，模型下架时显式回退提示）；推理级别可选自动/快速/平衡/深度，按模型能力灰化。
- **注意点**：上下文窗口、成本单价与思考能力可通过「联网补充模型数据」补全——宿主侧直连检索官方资料，由当前模型提炼，逐条溯源校验（数字必须能在来源原文中找到），**只追加不覆盖**。

![设置弹窗](docs/images/settings-modal.png)

![联网补充模型数据](docs/images/model-metadata.png)

### 上下文窗口与自动压缩

- **是什么**：控制每次请求注入的上下文规模，并在接近上限时自动压缩对话。
- **怎么用**：上下文窗口按「用户覆写 > 接口配置档 > 内核配置 > 内核模型表」解析，使自动压缩阈值与面板显示一致；可开启「自动压缩上下文」并设置占用阈值（默认 95%）。
- **注意点**：网关直接报上下文超限时仍会自动压缩；压缩会话可能耗时数分钟，可用超时设置取消。

### 效率模式

- **是什么**：控制提示词档位，即「平稳」「严格」「速推」三种行为倾向。
- **怎么用**：在设置中选择 `steady`（平稳，默认规则）、`strict`（严格，以真实证据验证结果、如实报告失败与跳过，适用于代码/文档/数据/分析/UI/发布等各类任务）或 `turbo`（速推，优先快速产出、减少探索）。主会话与子会话同档，修改后立即生效。
- **注意点**：内部纯文本任务（如描述增强、资产生成）在严格档只注入一行精简约束；标题/后续/记忆提取与整理/元数据/索引等 JSON 契约任务保持原 `raw JSON only` 解析口径。

### 会话导出

- **是什么**：把当前会话保存为可分享的文件。
- **怎么用**：通过命令面板导出为 Markdown、JSON 或脱敏的内核通信日志（见下方命令列表）。
- **注意点**：通信日志中的敏感信息已隐去。

### 界面主题与系统通知

- **是什么**：面板的视觉与提醒方式。
- **怎么用**：深/浅色切换（默认跟随编辑器主题），字号（紧凑/标准/大）与密度（紧凑/标准/宽松）可调，极光背景强度可调；Focus 视图只看对话；状态栏显示 agent 状态与当前模型，点击打开面板。
- **注意点**：系统通知分 `off` / `approvals` / `all` 三档；完成/失败可播放提示音。

![深色主题](docs/images/panel-dark.png)

### 长会话性能

- **是什么**：针对超长对话的性能优化。
- **怎么用**：超长转录采用离屏渲染与后缀挂载窗口，折叠内容首次打开才挂载，旧块的大 payload 自动释放——无需手动干预。
- **注意点**：用量与成本实时刷新，输入/输出分列显示，上下文占用百分比与费用估算同步更新。

## 扩展设置

以下键全部来自扩展清单声明（共 **55 项**）；默认值即扩展声明中的默认值，中文说明以本地化文案为准。

**面板行为**

| 设置项 | 默认值 | 说明 |
|---|---|---|
| `iflow.warmStart` | `true` | 打开窗口时就在后台启动内核，首次打开面板无需等待；代价是每个窗口约多占用 100MB 内存。 |
| `iflow.autoOpenPanel` | `false` | VS Code 启动后自动打开聊天面板。 |
| `iflow.restoreLastSession` | `false` | 打开面板时恢复上次使用的会话，没有可恢复记录时仍会新建。 |
| `iflow.autoTitle` | `true` | 会话首轮完成后自动生成简短 AI 标题，每个会话只生成一次。 |
| `iflow.nextStepSuggestions` | `true` | 每轮回复后额外调用一次模型推测下一步，以候选显示在输入框上方，会额外消耗 Token。 |
| `iflow.nextStepTimeoutSeconds` | `25` | 下一步建议最长等待秒数，0 = 不限（范围 0–300）。 |
| `iflow.soundFeedback` | `true` | 一轮回复完成或失败时播放提示音。 |
| `iflow.osNotifications` | `approvals` | 面板不可见时的系统通知：`off` / `approvals`（仅审批或提问）/ `all`（另含整轮完成）。 |
| `iflow.theme` | `auto` | 面板配色：`auto` 跟随编辑器 / `light` 固定浅色 / `dark` 固定深色。 |
| `iflow.uiFontSize` | `standard` | 面板文字大小：`compact` / `standard` / `large`。 |
| `iflow.uiDensity` | `standard` | 面板疏密：`compact` / `standard` / `comfortable`。 |
| `iflow.auroraIntensity` | `35` | 背景光斑不透明度，默认 35，范围 0–100（0 表示隐藏）。 |

**效率与语言**

| 设置项 | 默认值 | 说明 |
|---|---|---|
| `iflow.efficiencyMode` | `steady` | 提示词档位：`steady`（平稳，默认规则）/ `strict`（严格，以真实证据验证结果并如实报告失败与跳过，主会话与子会话同档，内部纯文本任务为精简约束）/ `turbo`（速推，快速产出、减少探索）；立即生效。 |
| `iflow.language` | `""` | 内核界面语言（`""` / `zh-CN` / `en-US`），留空不干预，重启内核后生效。 |

**超流体（Super Agent）**

| 设置项 | 默认值 | 说明 |
|---|---|---|
| `iflow.superAgent.integration` | `merge` | 完成后带回改动的方式：`merge`（自动合并，合并前预演）/ `pr`（推送分支并开 PR，需 gh 工具）/ `manual`（只保留分支手动合并）。 |
| `iflow.superAgent.maxConcurrent` | `5` | 同时运行的超流体数量上限（1–20），超出排队，立即生效。 |
| `iflow.superAgent.maxAttempts` | `2` | 失败后最多自动尝试次数（含首次，1–5）。 |
| `iflow.superAgent.dependencyPolicy` | `block` | 上游失败时依赖任务：`block` 跳过并标记阻塞 / `continue` 照常执行。 |
| `iflow.superAgent.fullTrust` | `false` | 完全信任模式：直接在主仓运行、保留全部工具与 MCP、可 push/开 PR/合并；仅在你完全信任派生任务时开启。 |
| `iflow.superAgent.keepWorktree` | `false` | 正常完成后是否保留工作目录；失败/中断始终保留。 |
| `iflow.superAgent.maxWorktrees` | `10` | 磁盘最多保留的已结束工作目录数（0–100，0 = 不限）；分支一律保留。 |
| `iflow.superAgent.defaultWorkspace` | `""` | 未打开文件夹时的默认工作区，留空用 `~/.iflow/workspace`。 |
| `iflow.superAgent.childToolAllowlist` | `[]` | 按工具名限制超流体可用的内置工具，留空不限制。 |
| `iflow.superAgent.childMcpServerAllowlist` | `[]` | 按服务器名限制超流体可访问的 MCP 服务器，留空不限制。 |
| `iflow.superAgentProfile` | `""` | 超流体发请求使用的 API 配置名，留空跟随主会话。 |
| `iflow.superAgentModel` | `""` | 超流体发请求使用的模型 id，留空用所选配置的模型名。 |

**QQ 远程渠道**

| 设置项 | 默认值 | 说明 |
|---|---|---|
| `iflow.qq.enabled` | `false` | 是否启用 QQ 远程任务通道。 |
| `iflow.qq.allowedUsers` | `[]` | 允许提交任务的 QQ 用户 openid（裸字符串或 `{openid, note}`），留空不接受单聊任务；含身份标识，建议不要提交到版本库。 |
| `iflow.qq.allowedGroups` | `[]` | 允许提交任务的 QQ 群 openid（格式同上），留空不接受群聊任务。 |
| `iflow.qq.workspace` | `""` | 远程任务运行的工作区目录，须为当前工作区根，留空即当前根。 |
| `iflow.qq.remotePolicy` | `supervised` | 远程任务可执行的范围：`readonly`（只读）/ `supervised`（需 QQ 审批，4 分钟未响应按拒绝）/ `trusted`（免审批，仅限完全掌控的账号与群）。 |
| `iflow.qq.maxConcurrentTasks` | `2` | 同时运行的远程任务数（1–10）。 |
| `iflow.qq.rateLimitPerMin` | `6` | 每分钟最多接受的远程任务数（1–60）。 |
| `iflow.qq.resultDetail` | `standard` | 回传结果详细程度：`summary` / `standard` / `full`。 |
| `iflow.qq.autoMerge` | `false` | 远程任务完成后是否自动合并其分支。 |

**模型与内核**

| 设置项 | 默认值 | 说明 |
|---|---|---|
| `iflow.nodePath` | `""` | 启动内核所用的 Node.js 可执行文件，留空则自动查找可用版本；一般无需修改。 |
| `iflow.contextWindowOverrides` | `[]` | 上下文窗口覆写，每行 `模型名=Token数`（如 `glm-4.6=200000`），优先于内置对照表。 |
| `iflow.costTable` | `[]` | 成本单价表，每行 `模型名=输入价,输出价`（USD/百万 Token），只影响面板估算。 |
| `iflow.thinkingModelRules` | 内置 6 条 | 思考能力规则（`pattern` / `supportsThinking` / 可选档位与上限），不区分大小写、先命中生效；本机手写条目不会被覆盖。 |

**记忆与知识库**

| 设置项 | 默认值 | 说明 |
|---|---|---|
| `iflow.autoMemoryCapture` | `true` | 每轮结束后提取长期记忆候选，确认后才写盘，会额外消耗 Token。 |
| `iflow.memoryExtractTimeoutSeconds` | `90` | 记忆提取最长等待秒数，0 = 不限（0–600）。 |
| `iflow.memoryMaintenanceEnabled` | `false` | 面板空闲时定期整理记忆自动维护段，默认只预览不改文件。 |
| `iflow.memoryMaintenanceIntervalDays` | `7` | 自动整理周期（天，1–90）。 |
| `iflow.memoryMaintenanceIdleMinutes` | `15` | 空闲多少分钟后才整理（1–240）。 |
| `iflow.memoryMaintenanceGlobalTokenBudget` | `4000` | 全局记忆自动维护段的 token 上限（500–50000）。 |
| `iflow.memoryMaintenanceProjectTokenBudget` | `2500` | 每个项目记忆文件自动维护段的 token 上限（500–50000）。 |
| `iflow.memoryMaintenanceTotalTokenBudget` | `12000` | 所有记忆文件自动维护段的 token 合计上限（1000–200000）。 |
| `iflow.memoryMaintenanceStrategy` | `report` | 整理策略：`report`（只预览）/ `apply`（备份后改写）。 |

**上下文与压缩**

| 设置项 | 默认值 | 说明 |
|---|---|---|
| `iflow.autoCompressOnIdle` | `false` | 回合结束且占用达阈值时，下一条消息前自动压缩；网关报超限时仍会压缩。 |
| `iflow.autoCompressThresholdPercent` | `95` | 触发自动压缩的上下文占用百分比（50–100）。 |
| `iflow.compressTimeoutSeconds` | `0` | 压缩会话最长等待秒数，0 = 不限（0–600）。 |

**Checkpoint（对话回退）**

| 设置项 | 默认值 | 说明 |
|---|---|---|
| `iflow.checkpoints` | `true` | 每轮对话记录一个轻量回退锚点，之后可按轮回退对话；不再保存工作区文件快照，也不改动项目的 `.git`。 |
| `iflow.checkpointMaxTurns` | `0` | 每会话最多保留的对话回退锚点轮数，超出后清理最旧的锚点；0 = 不限制。 |

**/init AI 项目索引**

| 设置项 | 默认值 | 说明 |
|---|---|---|
| `iflow.initIndex.enabled` | `true` | 执行 `/init` 时在 `.iflow/index/` 下生成 AI 优先的项目索引；原有 `AGENTS.md` 流程照常执行，索引并行产出。 |
| `iflow.initIndex.tokenBudget` | `10000` | 注入模型上下文的根索引 token 上限，超出时按顶层目录分组降级（所有指针仍可达）；模块卡按需加载不计入此上限（1000–200000）。 |

## 命令

命令面板（`Ctrl/Cmd+Shift+P`）中可用的命令（共 **10 个**），id 与标题均与扩展清单一致：

| 命令 id | 标题 |
|---|---|
| `iflow.openPanel` | iFlow：打开聊天面板 |
| `iflow.newSession` | iFlow：新建会话 |
| `iflow.askSelection` | 询问 iFlow |
| `iflow.addSelectionToContext` | 加入 iFlow 上下文 |
| `iflow.rememberSelection` | 记住选中内容 |
| `iflow.curateMemory` | 立即整理记忆 |
| `iflow.restartCli` | iFlow：重启（使设置生效） |
| `iflow.exportSessionMarkdown` | iFlow：导出会话为 Markdown |
| `iflow.exportSessionJson` | iFlow：导出会话为 JSON |
| `iflow.exportWireLog` | iFlow：导出内核通信日志（敏感信息已隐去） |

其中 `iflow.askSelection` / `iflow.addSelectionToContext` / `iflow.rememberSelection` 也挂在编辑器右键菜单（有待选区时显示）。此外，VS Code Chat 中可用 `@iflow <问题>` 走纯文本通道快速提问，富交互仍请在面板内完成。

## 常见问题

**为什么没有内置 OAuth 登录？**
当前版本的内核已移除官方 OAuth 登录分支，统一走 API 认证。因此依赖 iFlow 账号 OAuth 的用户需改用 API 配置（`baseUrl` + `apiKey` + `modelName`）。显式配置的 `baseUrl`（即便指向 iFlow 主机）不受影响；缺少 `baseUrl` 时会直接报错，不会回退到内置主机。

**为什么必须用 OpenAI 兼容端点？**
扩展与执行体通过 OpenAI 兼容协议通信，模型列表也来自端点的 `/models` 接口。因此必须提供一个含 `baseUrl`、`apiKey`、`modelName` 的兼容端点——任何遵循该协议的服务商均可，无需特定厂商账号。

**为什么主会话没有工具/审批卡？**
主会话只保留 4 个编排工具（`super-agent`、`todo_write`、`todo_read`、`ask_user_question`）：它负责规划、写任务书、看板与汇报，不直接读写文件或执行命令，因此没有工具审批卡。未被自动放行的权限请求一律默认拒绝，超流体编排工具自动放行；子会话执行类工具免审批、跑在本机真实 shell 中。QQ 远程任务的审批在 QQ 侧完成（见三档远程策略）。

**Checkpoint 为何只回退对话？**
文件快照与影子 Git 仓库已移除，Checkpoint 现在只记录每轮的轻量回退锚点，`iflow.checkpoints` 是总开关，`iflow.checkpointMaxTurns` 限制保留轮数（0 = 不限制）。回退只截断对话，不会改动你的项目文件，也不会碰 `.git`。

**密钥存哪里？**
API Key 只保存在 VS Code 的 SecretStorage 中，不落盘明文、不打日志；面板配置与终端执行体相互隔离。QQ 白名单等身份标识则保存在设置中，建议不要提交到版本库。

**子会话隔离与自动合并如何工作？**
每个超流体拥有独立进程、独立会话与独立 git worktree/分支（`iflow/super/<slug>-<unique>`），因此并行改同一项目也不会互相踩踏；采用单层拆解，子会话不再派发下级。完成后由宿主**串行**把分支合并回来——合并前用 `git merge-tree` 预演，只有会覆盖你未提交改动或仓库正处于合并中途时才让路，绝不替你 commit、stash 或撤销本地改动。也可配置为推送分支开 PR，或只保留分支由你在看板手动合并。

## 安全与信任边界

- API Key 只存 VS Code SecretStorage，不落盘明文、不打日志。
- 主会话只有 4 个编排工具，没有直接工具，也没有工具审批卡；未被自动放行的权限请求默认拒绝，超流体编排工具自动放行。
- 子会话执行类工具跑在本机真实 shell，且免审批，不提供沙箱隔离。
- QQ 远程审批在 QQ 侧完成，三档策略中 `supervised` 需 QQ 批准、`trusted` 免审批。
- 请在信任的项目中使用；处理不信任的代码库时建议在容器/虚拟机中运行 VS Code。
- MCP 仅供超流体使用，主会话不加载 MCP；按需配置工具白名单与 MCP 服务器白名单以收敛权限。

## License

[MIT](LICENSE)