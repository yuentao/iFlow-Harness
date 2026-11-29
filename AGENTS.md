# AGENTS.md — iFlow Harness 项目指令上下文

> 本文件是仓库级 AI 协作上下文。每条结论均来自实际读过的文件；证据不足处显式标注「未找到证据」。
> 用户偏好与纪律条目见文末「用户偏好与协作纪律」章节。

## 1. 项目概述与用途

`iflow-harness`（产品名「心流·驭光」）是一个 **VS Code 扩展**（`package.json`: `name: iflow-harness`, `publisher: yuantao`, `version: 3.13.0`, `engines.vscode: ^1.90.0`），把 iFlow CLI 的 Agent 能力图形化接入编辑器：通过 ACP（Agent Client Protocol）驱动随包分发的内置裁剪 CLI 子进程，以 NDJSON 分帧的 JSON-RPC 2.0 双向通信，在编辑器标签页完成对话、工具审批、Diff 回退、轮级回滚、会话持久化与恢复的完整 agent 工作流。

核心不变量（README.md「架构」节）：**会话状态只存在于 Extension Host，面板是它的投影**；**执行体固定为内置裁剪 CLI，缺失即报错，不探测 PATH/npm/本机 CLI，无回退**。

## 2. 技术栈与整体架构

### 2.1 技术栈（package.json `devDependencies`/`dependencies`）

- TypeScript 7（`typescript ^7.0.2`）、strict + `noUncheckedIndexedAccess` + `noUnusedLocals`（`tsconfig.json`）。
- React 19 + React DOM、zustand 5、Tailwind CSS 4、Vite 8、lucide-react、marked、highlight.js、mermaid、dompurify、gpt-tokenizer、ws。
- 测试：vitest 5 + jsdom + `@vitest/coverage-v8`；依赖检查：knip 6；打包：`@vscode/vsce` 4；图标：`@resvg/resvg-js`。
- 宿主产物为 CJS（`dist/extension.cjs`，`main` 指向它；包本身 `"type": "module"`，故输出 `.cjs`）；esbuild target `node20`，`vscode` external，`.md` 以 text loader 内联（`esbuild.mjs`）。CI 用 Node 22（`.github/workflows/ci.yml`）。
- 模块解析：主工程 `module: Node16` / `moduleResolution: Node16`，import 一律带 `.js` 扩展名（`tsconfig.json`）；`tsconfig.test.json` 与 webview 用 `Bundler` resolution。

### 2.2 三层单向数据流

```
webview/（React 投影） ←─ snapshot / blockPatch ─ shared/（纯 reducer） ←─ ACP 事件 ─ src/（Extension Host） ←─ NDJSON ─ 内置 CLI 子进程
webview/（用户操作） ── WebviewToHost 消息 ──→ src/panel/panel.ts 路由 ──→ AcpClient 调用
```

- `src/extension.ts:activate` 创建 `ChatPanel` 并注册全部命令、`@iflow` chat participant、选区入口、`warmStart` 预热、终端命令捕获与 URI handler。
- `src/acp/client.ts`：`AcpClient` spawn CLI，负责握手、文件回调（允许根 = 会话目录 + 已打开工作区根）、权限/提问/Plan 退出回调；`prompt` 默认无超时（0），只由用户 Stop 中断。
- `src/acp/jsonrpc.ts`：NDJSON 分帧 + JSON-RPC 2.0 路由，零 VSCode 依赖，8MB 帧上限；`errorMessage()` 是面向用户的错误抽取单一入口。
- `src/panel/store.ts`：节流快照并通过 `blockPatch` 增量下推；`shared/session-state.ts` 是纯 reducer（在宿主侧跑，webview 不跑协议逻辑）。
- `shared/messages.ts`：Extension Host ↔ WebView 消息协议与 `Block`/`SessionState`/`applyBlockPatch` 等类型（约 3170 行，类型单一真源）。
- `prompts/index.ts`：`prompts/*.md` 是模型可见提示词的唯一存放处，构建期以 text 内联进 bundle；`system-prompt`（主会话）与 `system-prompt-child`（子会话）两份模板需落盘，由 `ChatPanel` 写入自身 storage 后经 `IFLOW_SYSTEM_MD` 指向 CLI。模板缺失/占位符未填直接抛错，不降级。
- l10n：中文为源语言（`l10n/source.en.json` → 生成 `l10n/bundle.l10n.en.json` 与 `webview/src/i18n.ts`，见 §5.3）；manifest 文案走 `%key%` + `package.nls*.json`。
- vendor CLI：`scripts/vendor-cli.mjs` 将仓库内快照 `vendor/iflow-fork`（已进 git，产物快照，非 Mod 源码仓库）裁剪为 `vendor/iflow-cli`（gitignore，进 VSIX）；`src/acp/cli-locator.ts` 硬解析入口 `vendor/iflow-cli/bundle/entry.js`，无探测/回退。

### 2.3 Super Agent（超流体）子会话机制

- `shared/super-agent.ts`：子会话状态机与**宿主侧委派指令协议**——主 Agent 在回复里输出 `super-agent` 代码块，宿主流式扫描并派发；子会话没有内核级 report 工具，Report 由宿主观察到的生命周期事件推导。单层拆解：子会话不再派发下级。
- `shared/super-board.ts` / `super-status.ts` / `super-timeline.ts` / `super-tool-call.ts` / `super-tool-policy.ts` / `super-workspace.ts` / `super-agent-guard.ts`：看板、状态词表（终态单一真源在 `super-status.ts`）、时间线、工具调用归类、工具/MCP 白名单、工作区与护栏。
- `src/panel/super-agent-host.ts` / `super-agent.ts` / `super-store.ts` / `worktree.ts`：派发、并发池、独立 CLI 进程 + 独立 ACP 会话 + 独立 git worktree/分支（`iflow/super/<slug>-<unique>`）、串行合并与 `git merge-tree` 预演。
- 常量对齐纪律（`shared/super-agent.ts`）：`DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS = 5`、`DEFAULT_SUPER_MAX_ATTEMPTS = 2` 必须与 `package.json` 声明默认值一致，否则设置「声明了却不生效」。

## 3. 构建 / 运行 / 测试 / 打包命令

逐条来自 `package.json` 的 `scripts`（已用 `npm run` 列出脚本名交叉核验）。**不要臆造命令**；不确定时以 `package.json` 为准。

| 命令 | 实际调用 | 说明 |
| --- | --- | --- |
| `npm ci` | — | 按 `package-lock.json` 安装依赖（CI 首步） |
| `npm run icon` | `node scripts/generate-icon.mjs` | 仅重新生成 `media/icon.png` |
| `npm run l10n:gen` | `node scripts/gen-l10n.mjs` | 由 `l10n/source.en.json` 生成两份英文产物 |
| `npm run l10n:check` | `node scripts/gen-l10n.mjs --check` | 检查 l10n 漂移（CI 闸门） |
| `npm run build` | `npm run l10n:check && npm run icon && tsc -p tsconfig.json && node esbuild.mjs && vite build webview` | 宿主 + webview 全量构建 |
| `npm run webview:dev` | `vite build webview --watch` | webview 增量构建（watch） |
| `npm run webview:serve` | `node scripts/serve-webview.mjs` | 静态服务 `webview/dist`（默认 `127.0.0.1:8791`，README/webview 约定）；`file://` 会因 CORS 白屏 |
| `npm run typecheck` | `npm run typecheck:host && npm run typecheck:webview && npm run typecheck:test` | 三段 `--noEmit` 类型检查 |
| `npm run typecheck:host` | `tsc -p tsconfig.json --noEmit` | 宿主 + shared + prompts |
| `npm run typecheck:webview` | `tsc -p webview/tsconfig.json --noEmit` | webview |
| `npm run typecheck:test` | `tsc -p tsconfig.test.json --noEmit` | test + scripts（Bundler resolution） |
| `npm test` | `vitest run` | 单次运行（非 watch） |
| `npm run test:coverage` | `vitest run --coverage` | v8 覆盖率；CI 追加 `--testTimeout=20000` |
| `npm run lint:deps` | `knip` | 死代码/依赖检查（CI 闸门，`knip.json`） |
| `npm run harness` | `node scripts/harness.mjs` | 驱动真实 CLI 跑 ACP 全流程；**需先 build**（从 `dist/` 导入），支持 `--record`/`--probe`/`--prompt`/`--credentials` |
| `npm run probe:memory` | `node test/fixtures/probe-memory.mjs` | 记忆探针脚本 |
| `npm run probe:restore-concurrency` | `node test/fixtures/probe-restore-concurrency.mjs` | 恢复并发探针脚本 |
| `npm run vendor:cli` | `node scripts/vendor-cli.mjs` | 生成 `vendor/iflow-cli`；默认源为 `vendor/iflow-fork` 快照，可 `--force` / `--from-dir` / `--from` / `--version` |
| `npm run defaults:sync` | `node scripts/vendor-cli.mjs --sync-defaults` | 同步本机 `~/.iflow/` 默认规则到 `scripts/iflow-defaults/` |
| `npm run package` | `npm run vendor:cli -- --force && npm run build && vsce package --no-dependencies` | 打包 VSIX（不带 `--baseContentUrl`/`--baseImagesUrl`） |

CI（`.github/workflows/ci.yml`，仅 `release` 分支 push/PR，ubuntu/windows/macos 矩阵）：`npm ci` → `l10n:check` → `typecheck` → `lint:deps` → `npm audit --audit-level=high` → `test:coverage -- --testTimeout=20000` → `build`。`master` 不跑 CI。

本地 F5 调试前必须先 `npm run build` 并至少跑一次 `npm run vendor:cli`；`vendor/iflow-cli` 被 gitignore，缺失即报「内置 CLI 缺失」。

## 4. 关键目录职责

| 路径 | 职责 |
| --- | --- |
| `src/extension.ts` | 激活入口、命令注册、`@iflow` chat participant、选区入口、warmStart、终端捕获 |
| `src/acp/` | `client.ts` spawn/握手/回调；`jsonrpc.ts` 分帧与错误分类；`protocol.ts` wire 类型；`cli-locator.ts` 入口解析；`auth.ts`/`api-profiles.ts` 凭据与 Profile；`models-query.ts`（含 `updateCliSettings`）；`complete.ts`/`models-query.ts`/`web-search.ts`/`mcp-broker.ts`/`os-notify.ts` 等 |
| `src/panel/` | `panel.ts` 容器与消息路由（最大文件）；`store.ts` 快照；`settings-write-service.ts` 设置写入；`super-agent*.ts`/`super-store.ts`/`worktree.ts` 子会话；`session-persistence.ts`/`checkpoints.ts` 持久化与影子 git；`qq-host.ts`/`qqbot-host.ts` QQ 接线等 |
| `src/memory/`、`src/assets/`、`src/skills/`、`src/qq/` | 记忆读写与层级发现、知识库托管块；资产文档；Skill 扫描；QQ 任务派发 |
| `shared/` | 纯逻辑层：`messages.ts`、`session-state.ts`（reducer）、`super-*.ts`（看板/状态/委派/护栏）、上下文窗口与成本、MCP catalog/诊断、队列、导出、hunk、检查点、模型元数据、Provider 预设、错误建议等 |
| `webview/src/` | React 投影：`App.tsx`/`main.tsx`/`store.ts`（zustand + `createMockHost`）/`i18n.ts`/`styles.css`/`components/*`（控件统一收敛到 `components/ui.tsx`） |
| `prompts/` | 模型可见提示词模板 `.md` + `index.ts`（唯一 reader）+ `md.d.ts` |
| `l10n/` | `source.en.json`（单一真源）、`bundle.l10n.en.json`（生成物）；根 `package.nls.json`/`package.nls.zh-cn.json` 为 manifest 文案 |
| `scripts/` | `vendor-cli.mjs`、`harness.mjs`、`gen-l10n.mjs`、`generate-icon.mjs`、`serve-webview.mjs`、`read-changelog.mjs`、`iflow-defaults/` |
| `test/` | vitest 用例（`*.test.ts` / `*.test.tsx`）、`fixtures/` 探针、`helpers/`、`vscode-stub.ts`（`vscode` 别名桩） |
| `vendor/` | `iflow-fork`（进 git 的 CLI 快照）、`iflow-cli`（生成、`vendor:cli` 产物、gitignore）、`iflow-defaults`、`os-notify`（build 复制） |
| `.github/workflows/` | `ci.yml`、`release.yml`（均仅 `release` 分支） |

## 5. 开发约定

### 5.1 代码风格与模块

- TypeScript strict；`noUncheckedIndexedAccess`、`noUnusedLocals` 全开（`tsconfig.json`）。
- 宿主代码 import 带 `.js` 扩展名（Node16）；webview/test 用 Bundler resolution（`tsconfig.test.json`、`webview/tsconfig.json`）。
- 新增共享能力放 `shared/`（纯逻辑，便于单测）；新增 wire 消息必须**同时**更新 `shared/messages.ts` 两侧联合类型（`WebviewToHost`/`HostToWebview`）。
- 新增用户可见设置项：改 `package.json` `contributes.configuration`，并同步 `package.nls.json` 与 `package.nls.zh-cn.json`，且必须在 `package.json` 声明 `default`（`test/settings-declared.test.ts` 对账，见 §6 缺口）。

### 5.2 测试框架与命名

- vitest（`vitest.config.ts`）：`include: test/**/*.test.{ts,tsx}`；`testTimeout`/`hookTimeout` = 10000ms；`maxWorkers: 4`（Windows 上限制并发，保留 per-file 隔离）；`vscode` 别名指向 `test/vscode-stub.ts`；`.md` 经 `iflow-md-text` 插件当 text 加载（镜像 esbuild 契约）。
- 用例以 `*.test.ts` / `*.test.tsx` 命名放在 `test/`；禁止 `--no-isolate`（会让 `vi.mock` 跨文件泄漏）。
- 覆盖率 v8，阈值 `lines 78 / functions 74 / statements 75 / branches 68`；CI 因计时敏感用例放宽 timeout 到 20000ms。
- **测试数量不要写进文档**：以 `npm test` 实际输出为准（历史陷阱：文档写死数量很快漂移）。

### 5.3 i18n / l10n 流程

- 单一真源 `l10n/source.en.json`（中文 `t()` key → 英文，支持 `{host, webview}` per-target override）；改完跑 `npm run l10n:gen` 生成 `l10n/bundle.l10n.en.json` 与 `webview/src/i18n.ts`；`npm run l10n:check` 是 CI 闸门（`scripts/gen-l10n.mjs`）。
- Host 文案用 `vscode.l10n.t()`（中文为源语言）；manifest 用 `%key%` + `package.nls*.json`；webview 用 `webview/src/i18n.ts` 的 `t()`。新增文案不要硬编码。

### 5.4 设置持久化安全纪律（重点，必须遵守）

证据：`src/panel/settings-write-service.ts`、`src/acp/models-query.ts`、`src/acp/api-profiles.ts`、`test/panel-settings-write.test.ts`、`test/settings-write-service-direct.test.ts`。

- VSCode 配置（`iflow.*`）**只走** `vscode.workspace.getConfiguration("iflow").update(key, value, ConfigurationTarget.Global)` 单键合并（`settings-write-service.ts:writeUserSetting`）。禁止「读全量 JSON → 改 → 整文件写回」——`settings.json` 是用户可编辑文件，整文件写会覆写用户其它键。
- `~/.iflow/settings.json` 的写入**只走** `src/acp/models-query.ts:updateCliSettings`（tmp 文件 + 覆盖式 `renameSync`，带 Windows 瞬时 EPERM 重试；`api-profiles.ts` 全部经它）。禁止另写一套、禁止裸 `writeFileSync(settingsPath, ...)`。
- 任何涉及设置落盘的改动，验证时必须确认**原有键不丢**（`atomic-replace.test.ts`/`api-config-isolation-loader.test.ts` 覆盖并发外部写入）。
- 「设置写入失败」类 toast **必须携带真实错误信息**（只读 / JSON 损坏 / Settings Sync 冲突 / 旧 vsix / schema 拒绝）：`settings-write-service.ts` 的 `设置写入失败：{0}（{1}）` 带 `errorMessage(error)`，绝不降级为泛化「请检查设置」。
- 未注册 key（就地升级、窗口仍用旧 manifest）：stash 到 `globalState`（`iflow.pendingSettingsWrites`，**不落盘**），toast 提示重载窗口，`applyPendingSettings` 在重载后重放；读取时 stash 覆盖配置层且用 `hasOwnProperty`，避免 `false`/`0`/`""` 被当缺失。
- `SettingsWriteServiceDeps` 的四个成员全是**调用时**实时读取（箭头回调），不可在构造期快照；`SettingsWriteService` 不 import `panel.ts`（依赖单向）。

### 5.5 其它安全与发布约定

- 凭据与审批：API Key 只存 VSCode SecretStorage，不落盘明文/不打日志；`harness.mjs` 记录 wire 前脱敏，API key 不打印完整。`vendor:cli` 同步默认规则时排除 `settings.json`/`iflow_accounts.json`/`oauth_creds*`/`model-preferences.json`（含凭据或用户状态）。
- 审批默认拒绝，5 分钟超时自动拒绝并带存活看门狗；提问卡与审批共用超时，超时按空答案继续；webview nonce CSP + DOMPurify；执行类工具跑本机真实 shell，审批卡**不是沙箱**。
- 版本：`CHANGELOG.md` 顶部 `## [x.y.z]` 是版本唯一来源，必须与 `package.json` 的 `version` 同步（release 流程读它写 `package.json`）；改版本必须同时更新两处。
- 发布前若改过本机 `~/.iflow/` 默认规则，先 `npm run defaults:sync` 再提交。打包命令 `vsce package --no-dependencies`（不带 `--baseContentUrl`/`--baseImagesUrl`；`docs/**` 被 `.vscodeignore` 排除，README 图片在 Marketplace 预览打不开，是已知取舍）。

## 6. 证据缺口

- **本文件最初由子会话在隔离 worktree 中生成**；合并时主工作区存在一个未跟踪的同名 AGENTS.md 空文件（0 字节、无内容），已删除后由合并提交 `f58fbbd` 引入本文件（其第一父提交 `a2dba7b` 的树中确无此文件），当前 `git ls-files` 已能列出它。任务背景提到的「已有用户偏好记忆条目」实际来自会话上下文中注入的全局记忆清单（`~/.iflow/AGENTS.md`）。已逐条核对：其中项目特定的设置持久化纪律与代码完全吻合（见 §5.4），予以保留并强化；其余为跨项目用户偏好/环境事实，原样保留于 §7。
- `vendor/iflow-fork` 快照**已进 git**（`git ls-files vendor` 可见其文件，`.gitignore:11-12` 用 `!vendor/iflow-fork/` 显式反忽略），未逐项读取其内容；`vendor/iflow-cli`/`vendor/os-notify`/`vendor/iflow-defaults` 被 `.gitignore:10` 的 `vendor/*` 忽略、为生成产物。vendor 相关结论来自 `scripts/vendor-cli.mjs`、`esbuild.mjs`、README 与 `.gitignore` 行为。
- `webview/tsconfig.json`、`webview/vite.config.ts` 未逐行读取；webview 用 `Bundler` resolution、noEmit 的结论来自 `tsconfig.test.json`、`knip.json`、README 与 `npm run typecheck:webview` 脚本名。
- `.iflow/knowledge/index.md` 的「常用命令」节对 `typecheck`/`build` 的描述与 `package.json` 有漂移（漏 `typecheck:test`、漏 `l10n:check`），本文件一律以 `package.json` 为准，未采用索引里的旧描述。
- 本次未执行 `npm test` / `npm run typecheck` / `npm run build` 全套（纯文档任务，自查方式为逐条核对 `package.json` scripts 与文件路径）；命令真实性通过 `package.json` 全文与 `npm run` 脚本列表核验，不声称「全部跑通」。测试数量未写死，以实际输出为准。

## 7. 用户偏好与协作纪律（跨项目记忆条目，保留）

- 用户倾向使用**中文**交流。
- 讨论 UI/UX 问题时偏好**先给结论和诊断，再给统一规范原则与可落地清单**；重视交互一致性，尤其反对同一功能存在多个返回通道和图标语义错位。
- 纯文本修改**不用脚本**，逐行逐项手动编辑；可用 `replace` 工具逐条改文本。
- 用户机器（RTX 5070 Ti 16GB + 32GB RAM, Windows）跑大模型两个关键坑：显存工作集一旦超过约 15GB，WDDM 会静默换页到 RAM，前向从 1.4s 暴跌到 200s+，必须把 torch 峰值压在 ~14GB 以下。
- 当前 PowerShell 中 `curl` 被 `Invoke-WebRequest` 别名覆盖，真正 curl 需 `curl.exe`；PowerShell **不支持 `||` 与 `&&`**，多命令用 `if/else` 或分号。
- Android/iOS 系统字体缩放（fontScale）会按比例放大 px 单位文字，`text-size-adjust:100%` 只能阻止 font boosting，无法阻止 fontScale，且发生在渲染层，CSS 无法直接覆盖。
- 用户习惯用「继续」「继续下一步」等极简指令推进连续批量任务，期望助手自主分批实施、每批汇报改动与验证结论。
- 当前环境没有 gh CLI，也没有 GH_TOKEN/GITHUB_TOKEN，但 git 凭据助手 store 中存在有效 OAuth token（`gho_`），可通过 GitHub REST API 执行写操作（如创建 PR）。
- 用户在 PR/发布场景中期望助手主动监控 PR/CI 进度；CI 失败应拉取日志继续定位修复、推送更新并持续监控直到 CI 通过，中途不需要用户介入。
- **iflow-harness 设置持久化纪律**：见 §5.4——历史上曾因「读全量 JSON → 改 → 整文件写回」导致 `settings.json` 被完全覆写；VSCode 配置只走单键 `update(..., ConfigurationTarget.Global)`；`~/.iflow/settings.json` 只走 `updateCliSettings`（tmp + 覆盖式 rename 单键合并），禁止另写一套、禁止裸 `fs.writeFile`；任何设置落盘改动验证时必须确认原有键不丢；「设置写入失败」toast 必须携带真实错误信息。
