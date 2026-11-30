# AGENTS.md — iFlow Harness 仓库上下文

> 本文件只记录 **本仓库可验证的事实**，证据来自下列实际存在的文件：
> `README.md`、`package.json`、`tsconfig.json`、`tsconfig.test.json`、`vitest.config.ts`、
> `esbuild.mjs`、`knip.json`、`.vscodeignore`、`CHANGELOG.md`、
> `.github/workflows/ci.yml`、`.github/workflows/release.yml`，以及 `src/`、`shared/`、
> `webview/`、`prompts/`、`scripts/`、`test/`、`l10n/` 下的源码。
> 本文件本身被 `.vscodeignore` 排除，**不随 VSIX 发布**。

## 1. 项目定位

- VS Code 扩展 **iFlow Harness**（`package.json`: `name: "iflow-harness"`, `publisher: "yuantao"`, `version: "3.13.0"`, `license: "MIT"`），把 iFlow CLI 的 agent 能力接入编辑器（`README.md` 开头）。
- 通过 [ACP（Agent Client Protocol）](https://agentclientprotocol.com) 驱动**随包分发的内置裁剪 CLI**：NDJSON 分帧的 JSON-RPC 2.0 双向通信，在编辑器标签页完成对话、工具审批、Diff 回退、轮级回滚、会话持久化与恢复（`README.md`「架构」「亮点」）。
- 前置要求：VS Code `^1.90.0`（`package.json` `engines.vscode`）、可用的 OpenAI 兼容 API 端点（baseUrl + apiKey + modelName）；**无需单独安装 CLI**，内置 CLI 缺失即报错（`README.md`「前置要求」「架构」）。
- 激活：`"activationEvents": ["onStartupFinished"]`，入口 `"main": "./dist/extension.cjs"`（`package.json`）。

## 2. 架构与三层数据流

`README.md`「架构」描述的三层单向数据流：

```
webview/（React 投影） ← snapshot / blockPatch ← shared/（纯 reducer） ← ACP 事件 ← src/（Extension Host） ← NDJSON ← 内置 CLI 子进程
webview/（用户操作） → WebviewToHost 消息 → src/panel/panel.ts 路由 → AcpClient 调用
```

### 2.1 Extension Host（`src/`）

- `src/extension.ts`：`activate(context)` 创建 `ChatPanel` 并订阅销毁，启动终端记录器，调用 `warmStart()` / `prefetchSuperWorkspace()` / `sweepStaleAttachments()`，按 `iflow.autoOpenPanel` 打开面板；注册全部命令（`iflow.openPanel`、`iflow.restartCli`、`iflow.newSession`、`iflow.askSelection`、`iflow.addSelectionToContext`、`iflow.rememberSelection`、`iflow.curateMemory`、`iflow.exportSessionMarkdown`、`iflow.exportSessionJson`、`iflow.exportWireLog`）、`/openPanel` URI handler 与 `iflow.agent` chat participant；`deactivate()` 等待面板销毁。
- `src/acp/client.ts`：`AcpClient` 用 `spawn` 启动 CLI 并握手，`ACP_PROTOCOL_VERSION = 1`；`prompt()` 默认无超时（`0`），控制面默认 `60_000` / `120_000`；扩展方法含 `"session/set_tokens_limit"`、`"_iflow/agent/cancel"`、`"_iflow/mcp/status"`；`resolveAgentPath` 以 `PathBoundaryError` 约束 fs 回调边界；Windows 用 `taskkill /T /F` 杀进程树。
- `src/acp/jsonrpc.ts`：NDJSON + JSON-RPC 2.0 双向路由；`NdjsonParser.MAX_BUFFER_BYTES = 8 * 1024 * 1024`（`src/acp/jsonrpc.ts:285`），`JsonRpcPeer.request` 默认 `timeoutMs = 120_000`。
- `src/acp/protocol.ts`：ACP 线类型（对齐 CLI 0.5.19 `--experimental-acp`）及 iFlow 扩展；`src/acp/` 其余文件负责鉴权配置、模型查询、MCP 代理、系统通知、联网搜索等（`src/acp/` 目录）。
- `src/acp/cli-locator.ts`：`resolveVendoredEntry` 固定解析 `vendor/iflow-cli/bundle/entry.js`（`src/acp/cli-locator.ts:83`），**不探测系统 PATH、不回退到 npm 或本机 CLI**（`README.md`「架构」）；`buildAcpCommand` 生成 `--experimental-acp --stream`、`--include-directories`、`--allowed-mcp-server-names` 等参数，`MIN_NODE_MAJOR = 20`。
- `src/panel/panel.ts`：`ChatPanel` 持有 `AcpClient` 与 webview 生命周期，`buildHtml` 读取 `webview/dist/index.html` 并重写资源 URI / nonce CSP，经 `postToWebview` 下发消息。
- `src/panel/panel-routes.ts`：`WEBVIEW_ROUTES` 是唯一路由表（`satisfies Record<WebviewToHost["type"], WebviewRouteHandler>`），分派 `session` / `approval` / `superAgent` / `qq` 域，并有 `assertAllWebviewTypesRouted` 兜底。
- `src/panel/store.ts`：`SessionStore` 应用共享 reducer，节流快照默认 `flushIntervalMs = 80`，维护 `blockVersion` / `mutatedFrom`。
- 其他宿主模块：`src/panel/super-agent-host.ts`（超流体编排）、`session-persistence.ts`（转录原子写、`TRANSCRIPTS_KEY = "iflow.transcripts"`）、`checkpoint-service.ts`、`tool-diff-service.ts`、`attachments.ts`、`worktree.ts`；功能子目录 `src/memory/`、`src/skills/`、`src/assets/`、`src/qq/`（`src/` 目录列表）。

### 2.2 共享状态（`shared/`）

- `shared/session-state.ts` 是**纯 reducer**，只在 Extension Host 运行；webview 不跑协议逻辑、不持有会话真值，只渲染快照（`README.md`「架构」）。关键常量 `MAX_TOOL_OUTPUT_STORE_CHARS = 512 * 1024`、`MAX_TOOL_INPUT_DISPLAY_CHARS = 4096`。
- `shared/messages.ts` 定义两侧联合类型：`HostToWebview`（`shared/messages.ts:2301`，含 `snapshot`、`blockPatch`、`toast` 等）与 `WebviewToHost`（`shared/messages.ts:2594`，含 `ready`、`sendPrompt`、`cancel` 等）。**新增 wire 消息必须同时更新两侧联合类型**（`README.md`「开发与构建」）。
- `shared/checkpoints.ts`（磁盘索引 `version: 1`）、`shared/skills.ts`（从 `skill-scan.ts` 再导出并构建技能提示词）、`shared/memory-*.ts`、`shared/context-window.ts` 等均为纯逻辑模块（`shared/` 目录列表）。

### 2.3 Webview（`webview/`）

- `webview/src/main.tsx`：React 19 `createRoot` 挂载 `RootBoundary` / `App`，启动时调用一次 `setupHostListener()`。
- `webview/src/store.ts`：zustand `create<ChatStore>()` 组合 `session` / `super` / `qq` / `settings` / `ui` / `toast` slices；`installHostMessageSink` 把 `HostToWebview` 交给 `applyHostMessage`，启动时发 `{type:"ready"}`；缺少 `acquireVsCodeApi()` 时回退 `createMockHost()`。
- `webview/src/host-message-bus.ts` 是唯一 `window` message 入口，sink 优先再分发给 `subscribeHostMessage` 订阅者，并提供 `isKnownHostMessageType`。
- UI 用 Tailwind CSS 4、marked + highlight.js、DOMPurify、Mermaid、lucide-react（`package.json` `dependencies`；`webview/vite.config.ts`）。Vite 8（rolldown）按 vendor 拆包，`cssTarget: "chrome111"`（`webview/vite.config.ts`）。

### 2.4 超流体 / Super Agent（多子会话编排）

- `README.md`「超流（多超流体）」：主会话是协调者，**单层拆解**、子会话不再派发下级；每个超流体 = 独立 CLI 进程 + 独立 ACP 会话 + 独立 git worktree / 分支 `iflow/super/<slug>-<unique>`；宿主**串行**合并，合并前用 `git merge-tree` 预演，不替用户 commit / stash / 撤销本地改动。
- 相关设置见 `package.json`：`iflow.superAgent.integration` / `maxConcurrent` / `maxAttempts` / `dependencyPolicy` / `fullTrust` / `keepWorktree` / `maxWorktrees` / `defaultWorkspace` / `childToolAllowlist` / `childMcpServerAllowlist`，以及 `iflow.superAgentProfile`、`iflow.superAgentModel`。
- 编排实现在 `src/panel/super-agent-host.ts`、`super-agent.ts`、`super-store.ts`、`worktree.ts`；共享层有 `shared/super-agent.ts`、`super-board.ts`、`super-timeline.ts` 等（`src/panel/`、`shared/` 目录列表）。
- 子会话提示词模板：`prompts/super-agent-task.md`、`prompts/system-prompt-child.md`（`prompts/index.ts`）。

## 3. 构建、运行、测试与检查命令

以下命令名均来自 `package.json` 的 `scripts`（逐字核对）：

| 命令 | `package.json` 脚本 | 用途 |
|---|---|---|
| `npm ci` | — | 安装依赖（`README.md`「开发与构建」、`ci.yml`） |
| `npm run typecheck` | `npm run typecheck:host && npm run typecheck:webview && npm run typecheck:test` | 三端 `--noEmit` 类型检查 |
| `npm run typecheck:host` | `tsc -p tsconfig.json --noEmit` | 宿主 / shared / prompts |
| `npm run typecheck:webview` | `tsc -p webview/tsconfig.json --noEmit` | webview |
| `npm run typecheck:test` | `tsc -p tsconfig.test.json --noEmit` | 测试 / 脚本 |
| `npm test` | `vitest run` | 单次测试（非 watch） |
| `npm run test:coverage` | `vitest run --coverage` | 覆盖率测试 |
| `npm run lint:deps` | `knip` | 死代码 / 依赖检查（CI 闸门，**没有**通用的 `lint` 脚本） |
| `npm run build` | `npm run l10n:check && npm run icon && tsc -p tsconfig.json && node esbuild.mjs && vite build webview` | l10n 校验 + 图标 + tsc + esbuild 宿主包 + vite webview |
| `npm run webview:dev` | `vite build webview --watch` | webview 增量构建 |
| `npm run webview:serve` | `node scripts/serve-webview.mjs` | 静态服务 `webview/dist`（`127.0.0.1:8791`） |
| `npm run harness` | `node scripts/harness.mjs` | 驱动真实 CLI 跑 ACP 全流程（需先 build） |
| `npm run vendor:cli` | `node scripts/vendor-cli.mjs` | 从 `vendor/iflow-fork` 快照生成 `vendor/iflow-cli` |
| `npm run defaults:sync` | `node scripts/vendor-cli.mjs --sync-defaults` | 把本机默认规则同步到 `scripts/iflow-defaults/` |
| `npm run package` | `npm run vendor:cli -- --force && npm run build && vsce package --no-dependencies` | 打 VSIX |
| `npm run l10n:check` / `l10n:gen` | `node scripts/gen-l10n.mjs --check` / `node scripts/gen-l10n.mjs` | 本地化单一源校验 / 生成 |
| `npm run icon` | `node scripts/generate-icon.mjs` | 生成图标 |
| `npm run probe:memory` / `probe:restore-concurrency` | `node test/fixtures/probe-memory.mjs` / `node test/fixtures/probe-restore-concurrency.mjs` | 探针脚本 |

- 本地 F5 调试前必须先 `npm run build`（入口 `dist/extension.cjs`、面板读 `webview/dist/index.html`），并至少跑一次 `npm run vendor:cli`（`README.md`「开发与构建」）。
- `vendor/iflow-cli` 被 gitignore，缺失时扩展直接报「内置 CLI 缺失」，属刻意设计（`README.md`「开发与构建」、`.vscodeignore`）。
- `esbuild.mjs` 把 `src/extension.ts` 打成 `dist/extension.cjs`（CJS、`external: ["vscode"]`、`target: "node20"`、`minify: true`、`keepNames: true`、`.md` 作为文本内联），并把 `node_modules/node-notifier/vendor` 的通知二进制拷到 `vendor/os-notify/`。
- `webview/vite.config.ts` 输出 `webview/dist`，拆分 vendor chunks；`webview/index.html` 是入口 HTML。
- `knip.json` 配置入口 `webview/src/main.tsx`、`scripts/**/*.mjs`，忽略 `node-notifier` 依赖。

## 4. 测试约定

- 框架：**Vitest**（`package.json` `devDependencies.vitest`）；配置 `vitest.config.ts`：`include: ["test/**/*.test.{ts,tsx}"]`、`testTimeout = 10_000`、`hookTimeout = 10_000`、`maxWorkers = 4`；`vscode` 别名到 `test/vscode-stub.ts`。
- 所有测试位于 `test/`（`*.test.ts` / `*.test.tsx`），fixtures 在 `test/fixtures/`（`probe-memory.mjs`、`probe-restore-concurrency.mjs`、`fake-mcp-server.mjs` 等）；`test/vscode-stub.ts` 提供 `l10n.t`、`Disposable`、`Uri` 等最小 stub。
- vitest 用 `iflow-md-text` 插件镜像 esbuild 的 `.md` → text 契约；保留 per-file 隔离（禁止 `--no-isolate`，会造成 `vi.mock` 跨文件泄漏）。
- 覆盖率（v8）：`include` 覆盖 `src/**/*.ts`、`shared/**/*.ts`、`webview/src/**/*.{ts,tsx}`；阈值 lines 78 / functions 74 / statements 75 / branches 68。
- `ci.yml` 在 CI 中以 `npm run test:coverage -- --testTimeout=20000` 放宽计时敏感用例；`release.yml` 用 `npm test`。

## 5. 打包与发布

- `CHANGELOG.md` 顶部是版本唯一来源：首个 `## [x.y.z]` 同时提供版本号与发布摘要；`scripts/read-changelog.mjs` 解析并写入 `GITHUB_OUTPUT` 的 `version` / `notes`（`CHANGELOG.md` 头部、`release.yml`）。
- 新增版本需同步 `CHANGELOG.md` 与 `package.json` 的 `version`（`README.md`「发布」）；发布流程由 `release.yml` 自动把 CHANGELOG 版本写回 `package.json`。
- `ci.yml`：仅 `release` 分支的 push / PR，三平台矩阵（ubuntu / windows / macos，Node 22）跑 `npm ci` → `l10n:check` → `typecheck` → `lint:deps` → `npm audit --audit-level=high` → `test:coverage -- --testTimeout=20000` → `build`。
- `release.yml`：仅 `release` 分支 push 或手动触发（限 release），跑校验 → 读 CHANGELOG → 写版本 → `npm run package` → `gh release create/upload/edit` → `npx --yes @vscode/vsce@4.1.1 publish --oidc --packagePath <vsix>`。
- 打包为 `vsce package --no-dependencies`，**不带** `--baseContentUrl` / `--baseImagesUrl`；`docs/**` 被 `.vscodeignore` 排除，README 图片在 Marketplace 预览中打不开是已知取舍（`README.md`「发布」）。
- `.vscodeignore` 说明 VSIX 只带运行时产物（`dist/extension.cjs`、`webview/dist/**`、`media/`、清单与 README/LICENSE、`vendor/iflow-cli` 及其 node_modules），排除源码、测试、docs、`.github/`、`.iflow/`、`prompts/**`（提示词已内联）、`AGENTS.md`、中文命名内部报告等。

## 6. 其他约定

- **TypeScript**：`tsconfig.json` 为 `strict`、`noUncheckedIndexedAccess`、`noUnusedLocals`、`target/module/moduleResolution = ES2022/Node16/Node16`，宿主 import 一律带 `.js` 扩展名（`README.md`「架构」）；`tsconfig.test.json` 继承并改用 `ESNext` / `Bundler` + DOM + `react-jsx`（覆盖 `src`、`test`、`scripts`、`prompts`）；`webview/tsconfig.json` 为 `ESNext` / `Bundler` + `react-jsx`，包含 `../shared` 与 `../prompts/md.d.ts`。
- **本地化**：`l10n/source.en.json` 是单一源，`scripts/gen-l10n.mjs` 生成 `l10n/bundle.l10n.en.json`（由 `package.json` `"l10n": "./l10n"` 使用）与 `webview/src/i18n.ts`；`package.nls.json` / `package.nls.zh-cn.json` 负责清单中 `%...%` 占位翻译；新增用户可见设置项要同步这两个 nls 文件（`README.md`「开发与构建」）。CI 通过 `npm run l10n:check` 防漂移。
- **提示词**：`prompts/*.md` 是面向模型的模板唯一落脚点，`prompts/index.ts` 是唯一读取者（`loadPrompt` / `renderPrompt` / `{{占位符}}`），`prompts/md.d.ts` 声明 `*.md` 模块；构建期由 esbuild 内联为文本，已安装的扩展不含可读提示词文件（`prompts/index.ts` 头部注释、`.vscodeignore`）。
- **项目知识库**：工作区扫描生成 `.iflow/knowledge/index.md` + `manifest.json`，增量刷新只处理增删改；注入走文末托管块 `@.iflow/knowledge/index.md`（`README.md`「记忆与知识库」；本仓库自身也存在 `.iflow/knowledge/`）。
- **安全边界**：`README.md`「安全与信任边界」明确——执行类工具运行在本机真实 shell，审批卡不是沙箱，超流体免确认同样不提供沙箱；扩展侧 `fs/read_text_file` / `fs/write_text_file` 回调做目录边界校验，但不替代操作系统隔离。API Key 只存 VS Code SecretStorage（`README.md`「模型与配置」）。

## iFlow Added Memories
- iFlow-Harness 仓库的主干分支是 `master`，不存在 `main` 分支；发布 PR 应合入 `master`。
- iFlow-Harness 的发布链路约定：`ci.yml` 只在目标分支为 `release` 的 PR 上触发；版本需先合入 `master`，再合入 `release`，由 `release.yml` 打包 VSIX 并创建 GitHub Release。
- iFlow-Harness 发版时需在 `CHANGELOG.md` 顶部新增 `## [x.y.z] - YYYY-MM-DD` 条目，并同步修改 `package.json` 与 `package-lock.json` 的版本号；`read-changelog.mjs` 可解析版本与发布说明。
- iFlow-Harness 仓库中，合并或推送到 `release` 分支会同时触发 `Release` 与 `CI` 两个工作流；发布完成需确认两者都成功。
