# AGENTS.md — iFlow Harness 仓库协作约定

本文件归纳本仓库自身的开发事实，供在本仓库内工作的 AI 代理与贡献者参考。每条结论后给出仓库内的证据（路径 / 命令 / 配置键）；证据不足处明确标注「未找到依据」。

## 1. 项目定位

- 这是一个 VSCode 扩展：`package.json` 的 `name` 为 `iflow-harness`、`version` 为 `3.14.1`、`publisher` 为 `yuantao`、`license` 为 `MIT`；`displayName` 不是字面量而是 l10n 键 `%iflow.displayName%`（由 `l10n` / `package.nls*.json` 解析）。激活事件 `activationEvents: ["onStartupFinished"]`，入口 `main: "./dist/extension.cjs"`，清单 `l10n: "./l10n"`（`package.json`）。
- 用途：把 iFlow 内核的 agent 能力图形化接入编辑器——通过 ACP（Agent Client Protocol）驱动内置裁剪 CLI 子进程，以 NDJSON 分帧的 JSON-RPC 2.0 双向通信，在编辑器标签页完成对话、忙时入队、Diff 回退、对话回退、会话持久化与恢复。**会话状态只保存在 Extension Host，面板是它的投影**（`README.md`「架构」段、`shared/session-state.ts` 文件头）。
- 前置条件：VSCode `^1.90.0`（`package.json` 的 `engines.vscode`，`@types/vscode` 固定为 `1.90.0`）；无需单独安装 iFlow CLI——执行体固定为随包分发的内置裁剪 CLI（`vendor/iflow-cli`，默认源自仓库内 `vendor/iflow-fork` 快照），缺失即报错，不探测 PATH、不回退本机 CLI；需要可用的 OpenAI 兼容 API 端点（baseUrl + apiKey + modelName）。官方 OAuth 登录已由打包期 loader 剥离——`scripts/vendor-cli.mjs` 的 `PATCH_LOADERS` 在 vendoring 时注入 `oauth-strip-loader.cjs`、`telemetry-strip-loader.cjs`、`internal-host-strip-loader.cjs`（锚点必须唯一 + round-trip 校验，缺失或不唯一即硬失败）（`README.md`「前置要求」「亮点」、`scripts/vendor-cli.mjs`）。`vendor/iflow-fork/bundle/` 当前共有 20 个 `*loader.cjs`；其中由 `PATCH_LOADERS` 在 vendoring 时改写 bundle 的只有上述 3 个，其余 loader 文件随快照存在（目录清单、`scripts/vendor-cli.mjs`）。
- 版本唯一人工源是 `CHANGELOG.md` 顶部 `## [x.y.z] - 日期` 段（当前顶部为 `## [3.14.1] - 2026-12-02`）：`package.json` 当前 `version` 与之一致；release 流程由 `scripts/read-changelog.mjs` 用 `/^##\s+\[?(\d+\.\d+\.\d+)\]?[^\n]*\n\n?/m` 从 CHANGELOG 顶部读出版本与摘要写入 `GITHUB_OUTPUT`（脚本内无硬编码版本号），再由 `.github/workflows/release.yml` 的 `Write version into package.json` 步骤从 `steps.changelog.outputs.version` 动态写入 `package.json`（`scripts/read-changelog.mjs`、`.github/workflows/release.yml`、`CHANGELOG.md`）。

## 2. 技术栈

- 语言与编译：TypeScript strict（`devDependencies.typescript: ^7.0.2`）；宿主 `tsconfig.json` 为 `target: ES2022`、`module/moduleResolution: Node16`、`strict: true`、`noUncheckedIndexedAccess: true`、`noUnusedLocals: true`、`declaration: true`、`sourceMap: true`、`rootDir: "."`、`outDir: "dist"`、`include: ["src","shared","prompts"]`（`tsconfig.json` 的 `compilerOptions` + `include`）。`tsconfig.test.json` 继承宿主配置并设 `noEmit: true`、`outDir: null`，改为 `module: ESNext` / `moduleResolution: Bundler` / `lib: ["ES2022","DOM","DOM.Iterable"]` / `jsx: react-jsx` / `types: ["vite/client","node"]`，`include` 为 `["src","test","scripts","prompts"]`——相对宿主 `["src","shared","prompts"]` 新增 `test`、`scripts` 但**移除** `shared`（`tsconfig.test.json` 的 `compilerOptions` + `include`）。`webview/tsconfig.json` 独立配置 `target: ES2022`、`module: ESNext` / `moduleResolution: Bundler` / `strict: true` / `noUnusedLocals: true` / `noEmit: true`、`jsx: react-jsx`，`include: ["src","../shared","../prompts/md.d.ts"]`（三份 tsconfig）。
- Node16 模块解析下，`import` 一律带 `.js` 扩展名；`package.json` 为 `"type": "module"`，故 esbuild 输出 CJS 时用 `.cjs` 扩展名（`README.md`「架构」、`esbuild.mjs` 注释）。
- 宿主 bundle：`esbuild` `^0.28.2`，入口 `src/extension.ts` → `dist/extension.cjs`，`bundle: true`、`external: ["vscode"]`、`format: cjs`、`platform: node`、`target: node20`、`minify: true`、`keepNames: true`、`sourcemap: true`、`loader: { ".md": "text" }`、`logLevel: "info"`（`esbuild.mjs`）。此外 `esbuild.mjs` 从 `node_modules/node-notifier/vendor` 复制 `mac.noindex`、`snoreToast`、`terminal-notifier-LICENSE` 及 node-notifier 的 `LICENSE`（重命名为 `node-notifier-LICENSE`）到 `vendor/os-notify/`（供 `src/acp/os-notify.ts` 直接 spawn）；源目录缺失即抛错：``missing node_modules/node-notifier/vendor — run `npm ci` before `npm run build` (node-notifier vendors the toast binaries).``（`esbuild.mjs`）。
- 前端：`react` / `react-dom` 19（`^19.2.8`）、`zustand` 5（`^5.0.15`）、`lucide-react` `^1.42.0`、`marked` `^18.0.11` + `highlight.js` `^11.12.0` + `mermaid` `^11.17.2` + `dompurify` `^3.5.0`、`gpt-tokenizer` `^4.0.0`、`ws` `^8.18.0`（`package.json` 的 `dependencies`，共 10 项）；`vite` `^8.4.0` + `tailwindcss` `^4.3.3` + `@vitejs/plugin-react` `^6.1.1` + `@tailwindcss/vite` `^4.3.3`，webview 构建配置在 git 跟踪的 `webview/vite.config.ts`（Vite 8 下用 `build.rolldownOptions.output.manualChunks` 按 vendor 拆包，设 `cssTarget: "chrome111"` 与 `chunkSizeWarningLimit: 700`）（`devDependencies`、`webview/vite.config.ts`、`knip.json` 的 `vite.config`）；图标生成用 `@resvg/resvg-js` `^2.6.2`（`devDependencies`、`scripts/generate-icon.mjs`）。
- 协议：ACP + NDJSON 分帧 JSON-RPC 2.0，单帧上限 8MB——`NdjsonParser.MAX_BUFFER_BYTES = 8 * 1024 * 1024`（`src/acp/jsonrpc.ts:285`）；`src/acp/jsonrpc.ts` 文件头声明零 VSCode 依赖（`README.md`「架构」、该文件头注释）。
- 测试：vitest `^5.0.0` + jsdom `^30.0.1` + `@vitest/coverage-v8` `^5.0.0`（`package.json` 的 `devDependencies`、`vitest.config.ts`）。
- 依赖治理与打包：`knip` `^6.37.0`（`knip.json`）、`@vscode/vsce` `^4.1.1`（`package.json`、`.github/workflows/release.yml`）、`node-notifier` `^12.1.0`（仅用于 vendor 二进制来源，不 import / 不进 bundle，`devDependencies`、`esbuild.mjs` 注释、`knip.json` 的 `ignoreDependencies`）。`devDependencies` 共 18 项、`dependencies` 共 10 项（`package.json`）。

## 3. 命令（以 `package.json` 的 `scripts` 为准）

下表覆盖 `package.json` `scripts` 的**全部 19 项**（已逐条计数核对），实际脚本逐字照录：

| 命令 | 实际脚本 | 用途（证据） |
|---|---|---|
| `npm run icon` | `node scripts/generate-icon.mjs` | 生成图标（`package.json`） |
| `npm run l10n:gen` | `node scripts/gen-l10n.mjs` | 由单一源生成两个英文 i18n 产物（`scripts/gen-l10n.mjs`） |
| `npm run l10n:check` | `node scripts/gen-l10n.mjs --check` | 检测 i18n 漂移，非零退出（`scripts/gen-l10n.mjs`） |
| `npm run build` | `npm run l10n:check && npm run icon && tsc -p tsconfig.json && node esbuild.mjs && vite build webview` | 完整构建宿主 + webview（`package.json`） |
| `npm run webview:dev` | `vite build webview --watch` | webview 增量构建（`package.json`） |
| `npm run webview:serve` | `node scripts/serve-webview.mjs` | 静态服务 webview/dist（脚本内 `DEFAULT_PORT = 8791`，监听 `127.0.0.1`） |
| `npm run typecheck` | `npm run typecheck:host && npm run typecheck:webview && npm run typecheck:test` | 三段类型检查汇总（`package.json`） |
| `npm run typecheck:host` | `tsc -p tsconfig.json --noEmit` | 宿主类型检查（`package.json`） |
| `npm run typecheck:webview` | `tsc -p webview/tsconfig.json --noEmit` | webview 类型检查（`package.json`） |
| `npm run typecheck:test` | `tsc -p tsconfig.test.json --noEmit` | 测试类型检查（`package.json`） |
| `npm test` | `vitest run` | 单次测试，非 watch（`package.json`） |
| `npm run test:coverage` | `vitest run --coverage` | 覆盖率测试（`package.json`） |
| `npm run lint:deps` | `knip` | 死代码 / 依赖检查，CI 闸门（`knip.json`、`.github/workflows/ci.yml`） |
| `npm run harness` | `node scripts/harness.mjs` | 驱动真实 CLI 跑 ACP 全流程；脚本从 `dist/src/**` 导入，需先 `tsc`/build（`scripts/harness.mjs`、`README.md`） |
| `npm run probe:memory` | `node test/fixtures/probe-memory.mjs` | 记忆探针（`package.json`、`test/fixtures/`） |
| `npm run probe:restore-concurrency` | `node test/fixtures/probe-restore-concurrency.mjs` | 恢复并发探针（`package.json`、`test/fixtures/`） |
| `npm run vendor:cli` | `node scripts/vendor-cli.mjs` | 从 `vendor/iflow-fork` 快照生成 `vendor/iflow-cli`（`README.md`、`scripts/vendor-cli.mjs`） |
| `npm run defaults:sync` | `node scripts/vendor-cli.mjs --sync-defaults` | 把本机 `~/.iflow/` 顶层规则 json 同步到 `scripts/iflow-defaults/`（跳过 settings.json 等 denylist；目录现有 6 个 json：`kimi-request-overrides.json`、`multimodal-models.json`、`output-token-limits.json`、`stream-toolcall-repair.json`、`thinking-models.json`、`web-search.json`）（`package.json`、`scripts/vendor-cli.mjs`、目录清单） |
| `npm run package` | `npm run vendor:cli -- --force && npm run build && vsce package --no-dependencies` | 打包 VSIX（`package.json`） |

安装依赖用 `npm ci`（`README.md`「开发与构建」、两份 workflow 的 `Install dependencies` 步骤）。

关于「运行」：`package.json` 的 `scripts` **没有** `dev` / `start` 脚本，未找到独立的宿主启动 npm 脚本（依据：`package.json` 的 `scripts` 全量清单）。宿主调试走 VSCode F5，但必须先 `npm run build` 并至少跑一次 `npm run vendor:cli`（`README.md`「开发与构建」）；webview 单独联调用 `webview:dev` / `webview:serve`（`package.json`）。

`package.json` 的 `contributes.configuration.properties` 当前有 **55 个** `iflow.*` 设置键（按清单实际条目计数；`test/settings-declared.test.ts` 的 `ALL_KEYS` 快照同样锁 55 项，Checkpoint 只保留 `iflow.checkpoints` 与 `iflow.checkpointMaxTurns`）。`README.md`「扩展设置」的设置项计数与实现一致（55 项）（`package.json`、`test/settings-declared.test.ts`、`README.md`）。

## 4. 高层架构与关键目录

三层单向数据流（`README.md`「架构」）：

```
webview/（React 投影）  ←── snapshot / blockPatch ←── shared/（纯 reducer） ←── ACP 事件 ──  src/（Extension Host）  ←── NDJSON ──  内置 CLI 子进程
webview/（用户操作）   ──→ WebviewToHost 消息 ──→ src/panel/panel.ts 路由 ──→ AcpClient 调用
```

- `src/` — Extension Host 宿主进程（67 个 `.ts`）：`extension.ts` 入口；`src/acp/` 放 ACP 客户端与协议（`client.ts`、`jsonrpc.ts`、`protocol.ts`、`auth.ts`、`api-profiles.ts`、`cli-locator.ts`、`complete.ts`、`internal-completion.ts`、`cli-tokens-limit.ts`、`models-query.ts`、`mcp-broker.ts`、`os-notify.ts`、`web-search.ts`，共 13 个）；`src/panel/`（24 个）放面板宿主、消息路由、store 与快照、Checkpoint、会话持久化/恢复、超流体宿主、工作区根等（`panel.ts`、`panel-routes.ts`、`store.ts`、`snapshot-builder.ts`、`checkpoint-service.ts`、`checkpoints.ts`、`session-persistence.ts`、`session-restore.ts`、`super-agent.ts`、`super-agent-host.ts`、`super-store.ts`、`worktree.ts`、`workspace-roots.ts`、`workspace-roots-service.ts`、`attachments.ts`、`tool-diff-service.ts`、`settings-write-service.ts`、`context-window-overrides.ts`、`qq-host.ts`、`qqbot-host.ts`、`status-presenter.ts`、`terminal.ts`、`usage-provenance-service.ts`、`wire-log.ts`）；`src/memory/`（11 个）记忆、知识库、整理调度与项目索引（`service.ts`、`knowledge.ts`、`extract.ts`、`curate-llm.ts`、`maintenance.ts`、`maintenance-meta.ts`、`maintenance-scheduler.ts`、`init-index.ts`、`backup.ts`、`discovery.ts`、`files.ts`）；`src/qq/`（16 个）QQ 远程渠道（`service.ts`、`wiring.ts`、`store.ts`、`config.ts`、`lease-host.ts`、`panel-host.ts`、`settings-host.ts`、`pending-users.ts`、`translate.ts`，另有 `qqbot/` 子目录放 `adapter.ts`、`bind.ts`、`protocol-client.ts`、`protocol.ts`、`qr-png.ts`、`ws-transport.ts`，`adapter/` 子目录放 `types.ts`）；`src/skills/`、`src/assets/` 资产服务（各一个 `service.ts`）（目录清单）。
- `shared/` — Host 与 WebView 共用的纯逻辑与类型层（50 个 `.ts`，含 `gpt-tokenizer.d.ts`）：`session-state.ts` 是处理所有 ACP 事件的 reducer（文件头：`Pure session-state reducer… WebView never runs protocol logic`），`messages.ts` 定义 Host ↔ WebView wire 消息类型（文件头：`type-safe both sides`）；另有 `hunks.ts`、`context-window*.ts`、`checkpoints.ts`、`queue.ts`、`export.ts`、`redact.ts`、`provider-presets.ts`、`context-source.ts`、`error-advice.ts`、`session-nav.ts`、`turn-changes.ts`、`skills.ts`、`skill-scan.ts`、`asset-gen.ts`、`asset-toml.ts`、`command-preexec.ts`、`error-patterns.ts`、`init-index.ts`、`json-extract.ts`、`mcp-catalog.ts`、`mcp-diagnosis.ts`、`memory-curate.ts`、`memory-format.ts`、`model-metadata.ts`、`notifications.ts`、`panel-constants.ts`、`path-key.ts`、`reasoning-salvage.ts`、`restore-machine.ts`、`swallow.ts`、`turn-followup.ts`、`url.ts`；超流体与 QQ 的共享逻辑集中在 `super-*.ts`（`super-agent.ts`、`super-board.ts`、`super-status.ts`、`super-timeline.ts`、`super-tool-call.ts`、`super-tool-policy.ts`、`super-workspace.ts`、`super-profile.ts`、`super-agent-guard.ts`、`super-git-identity.ts`）与 `qq-*.ts`（`qq-task.ts`、`qq-lease.ts`、`qq-command.ts`、`qq-access.ts`）。注意 `shared/session-state.ts:18` 会 `import { l10n } from "vscode"`：共用层并非零 VSCode 依赖，零依赖的是协议帧层 `src/acp/jsonrpc.ts`（`shared/` 下仅此一处 `from "vscode"`）。
- `webview/` — React 面板投影（`webview/src/` 共 68 个文件，其中 66 个 `.ts/.tsx`）：`src/main.tsx` 入口、`src/App.tsx`、`src/store.ts` + `src/store/{slices,handlers}/`（UI/会话/设置/超流体/QQ/toast 分片，另有 `store/runtime.ts`、`store/types.ts`）、`src/components/`（统一控件在 `components/ui.tsx`，其余含 `Composer.tsx`、`DiffView.tsx`、`SuperAgentBoard.tsx`、`SettingsModal.tsx` 等）、`src/i18n.ts`（生成产物）、`src/styles.css`，根目录另有 `format.ts`、`highlight.ts`、`host-message-bus.ts`、`initializing-label.ts`、`use-host-message.ts` 与 `assets/`；构建配置 `vite.config.ts`（git 跟踪）、独立 `tsconfig.json`、`index.html`。WebView 不跑协议逻辑、不持有会话真值（`README.md`「架构」、`shared/session-state.ts` 头注释）。
- `prompts/` — 以 `.md` 存放的提示词模板 + `index.ts` 汇总 + `md.d.ts` 声明（24 个文件：22 个 `.md`，如 `system-prompt.md`、`system-prompt-child.md`、`super-agent-task.md`、`super-child-memory-rules.md`、`init-index*.md`、`knowledge*.md`、`followup*.md`、`asset-gen*.md`、`efficiency-*.md`、`ask-selection.md`、`enhance.md`、`memory-curate.md`、`model-metadata.md`）；esbuild 以 `loader: { ".md": "text" }` 内联进 `extension.cjs`，`.vscodeignore` 排除 `prompts/**`（`esbuild.mjs`、`.vscodeignore`、目录清单）。
- `test/` — vitest 用例（319 个文件，其中 303 个 `.ts/.tsx`，298 个 `.test.{ts,tsx}`；`vitest.config.ts` 的 `include: ["test/**/*.test.{ts,tsx}"]`）、`test/fixtures/`（15 个探针与复现脚本，如 `probe-*.mjs`、`repro-*.mjs`、`fake-mcp-server.mjs`、`vscode-stub-loader.mjs`）、`test/helpers/`（`store-mock.ts`、`temp-dir.ts`）、`test/vscode-stub.ts`（`vitest.config.ts` 把 `vscode` 别名指向它）（目录清单、`vitest.config.ts`）。
- `scripts/` — 构建 / 发布辅助 `.mjs`（根目录 6 个：`gen-l10n.mjs`、`generate-icon.mjs`、`harness.mjs`、`read-changelog.mjs`、`serve-webview.mjs`、`vendor-cli.mjs`），以及 `iflow-defaults/`（6 个默认规则 json，见第 3 节）；共 12 个文件（目录清单）。
- `l10n/` — 英文 i18n 单一源 `source.en.json` 与生成产物 `bundle.l10n.en.json`；中文为源语言（`scripts/gen-l10n.mjs` 头注释、目录清单）。`l10n/` 不在 `.vscodeignore` 排除列表内，随 VSIX 分发（`.vscodeignore`）。
- `vendor/` — 当前 checkout / 工作区**仅有** `iflow-fork` 快照（源，git 跟踪；`bundle/` 下 20 个 `*loader.cjs`）；`iflow-cli` 由 `npm run vendor:cli` 生成、`os-notify/` 由 `esbuild.mjs` 从 node-notifier 复制，这两个目录在当前工作区均不存在，且都被 `.gitignore` 的 `vendor/*` 规则忽略（`.gitignore`、`.vscodeignore`、`esbuild.mjs`、目录清单）。打包时 `.vscodeignore` 排除 `vendor/iflow-fork/**`，但保留 `vendor/iflow-cli/**` 并通过 `!vendor/iflow-cli/node_modules/**` 反向包含其运行时依赖（`.vscodeignore`）。
- `docs/` — 文档与截图（16 个文件：`init-ai-first-index-design.md` + `images/` 下 15 张 png），被 `.vscodeignore` 排除（目录清单、`.vscodeignore`）。
- `.iflow/` — 运行时 / 生成数据：`index/`（`/init` 生成的 AI 项目索引，含 `root.md`、`modules/`、`groups/`、`manifest.json`、`deps.md`、`drift.md`、`incomplete.md`、`symbols.md`）、`knowledge/`（`index.md` + `manifest.json`）、`screens/`（UI 截图）；`.vscodeignore` 整体排除 `.iflow/**`（目录清单、`.vscodeignore`）。
- `.github/workflows/` — 仅 `ci.yml`、`release.yml` 两条（目录清单）。

## 5. 关键功能与模块索引

- **状态与协议**：会话真值只在宿主，`shared/session-state.ts` 归约 ACP 事件，`src/panel/store.ts` 节流快照并由 `blockPatch` 增量下推；wire 消息类型统一在 `shared/messages.ts`（`README.md`「架构」、两文件头）。
- **轮级 Checkpoint（仅对话回退）**：每轮对话前记录一个用户轮锚点（用户块稳定 id / 轮次 / 标签），「回滚到此轮」只截断该消息及之后的对话；不再拍摄工作区文件快照，也不使用影子 git 仓库。对应 `shared/checkpoints.ts`、`src/panel/checkpoint-service.ts`（索引落盘与轮数裁剪）、`webview/src/components/MessageList.tsx` 与 `TurnChanges.tsx`（单档「回退对话」）；设置仅保留 `iflow.checkpoints`（总开关）与 `iflow.checkpointMaxTurns`（锚点保留轮数）。
- **超流体（多子会话）**：主会话单层拆解派发，每个超流体独立 CLI 进程 + ACP 会话 + git worktree / 分支（`iflow/super/<slug>-<unique>`），免确认、宿主串行合并（合并前 `git merge-tree` 预演）；对应 `shared/super-*.ts`、`src/panel/super-agent*.ts`、`src/panel/worktree.ts`、`prompts/super-agent-task.md`，设置见 `iflow.superAgent*`（`README.md`「超流（多超流体）」、`package.json`）。
- **QQ 远程渠道**：按 openid 白名单限用户 / 群，三档远程策略 `readonly` / `supervised` / `trusted`，并发与限流可配；对应 `src/qq/`、`shared/qq-*.ts`、`src/panel/qq-host.ts`、`qqbot-host.ts`，设置见 `iflow.qq.*`（`README.md`「QQ 远程渠道」、`package.json`）。
- **记忆 / 知识库 / 项目索引**：层级记忆加载与面板内联编辑（`src/memory/service.ts`、`files.ts`、`extract.ts`、`curate-llm.ts`），记忆自动维护（`maintenance*.ts`、设置 `iflow.memoryMaintenance*`），项目知识库 `.iflow/knowledge/index.md` 增量刷新（`src/memory/knowledge.ts`、`prompts/knowledge*.md`），`/init` AI 项目索引（`shared/init-index.ts`、`src/memory/init-index.ts`、`prompts/init-index*.md`、`docs/init-ai-first-index-design.md`，设置 `iflow.initIndex.*`）。
- **效率模式 / 提示词**：`iflow.efficiencyMode`（`steady` / `strict` / `turbo`）决定往主会话 prompt 注入 `prompts/efficiency-steady.md` / `efficiency-strict.md` / `efficiency-turbo.md`；`steady` 是 CLI 固有默认（首轮不注入），另两档首轮注入。子会话任务书同档前置对应块（`src/panel/super-agent.ts` / `super-agent-host.ts`）；内部纯文本任务在 `strict` 下只注入 `prompts/efficiency-strict-internal.md` 的精简约束，JSON 契约任务保持原解析口径。消费侧 `shared/session-state.ts` 的 `EFFICIENCY_*_PROMPT` 剥除列表须与 `prompts/index.ts` 常量、`prompts/`、`package.json` enum 同步。
- **模型配置 / 上下文与压缩**：`/models` 列表查询与元数据补齐见 `src/acp/models-query.ts`、`shared/model-metadata.ts`、`prompts/model-metadata.md`，API 配置档位见 `src/acp/api-profiles.ts`、`shared/provider-presets.ts`；上下文窗口 / 成本 / 思考规则覆写对应 `iflow.contextWindowOverrides`、`iflow.costTable`、`iflow.thinkingModelRules`（实现见 `shared/context-window.ts`、`shared/context-window-overrides.ts`），自动压缩与下一步超时对应 `iflow.autoCompressOnIdle` / `iflow.autoCompressThresholdPercent` / `iflow.compressTimeoutSeconds` / `iflow.nextStepTimeoutSeconds`（`README.md`「扩展设置 / 模型与内核」「上下文与压缩」「面板行为」、`package.json`、目录清单）。
- **系统通知 / 面板外观**：`iflow.osNotifications` 由 `src/acp/os-notify.ts` spawn `vendor/os-notify/` 的 toast 二进制实现；主题 / 字号 / 疏密 / 极光 / 提示音对应 `iflow.theme` / `iflow.uiFontSize` / `iflow.uiDensity` / `iflow.auroraIntensity` / `iflow.soundFeedback`，启动预热与会话恢复对应 `iflow.warmStart` / `iflow.autoOpenPanel` / `iflow.restoreLastSession`（`esbuild.mjs`、`README.md`「扩展设置 / 面板行为」、`package.json`）。
- **提示词单一真源与语言契约**：模型提示词文案只在 `prompts/*.md`，由 `prompts/index.ts` 的 `templates` 唯一注册（`loadPrompt` 对未注册名抛错）；`USER_VISIBLE_PROMPT_TEMPLATES` 白名单与 `USER_VISIBLE_LANGUAGE_RULE` 是用户可见输出语言规则的唯一权威定义，机器 / 输入型模板（如 `system-prompt*.md`、`super-child-memory-rules.md`、`init-index*.md`、`knowledge*.md`）刻意不入白名单（`prompts/index.ts`、`test/prompt-language-contract.test.ts`）。
- **MCP / 模型元数据 / 安全**：MCP 供超流体使用、目录卡片与诊断对应 `src/acp/mcp-broker.ts`、`shared/mcp-catalog.ts`、`shared/mcp-diagnosis.ts`；模型列表查询 `/models` 与元数据补齐对应 `src/acp/models-query.ts`、`shared/model-metadata.ts`、`prompts/model-metadata.md`；API Key 只存 VSCode SecretStorage，审批默认拒绝并有 5 分钟超时看门狗，Webview 走 nonce CSP + DOMPurify（`README.md`「模型与配置」「凭据与审批安全」）。
- **资产与 CLI 扩展面**：技能 / 命令 / 子代理的扫描与浏览对应 `src/skills/service.ts`、`shared/skills.ts`、`shared/skill-scan.ts`；资产生成对应 `src/assets/service.ts`、`shared/asset-gen.ts`、`shared/asset-toml.ts`、`prompts/asset-gen*.md`（目录清单、`README.md`「亮点」）。

## 6. 测试与覆盖率

- 配置来源 `vitest.config.ts`：`include: ["test/**/*.test.{ts,tsx}"]`；`testTimeout` / `hookTimeout` 均为 `10_000`ms；`maxWorkers: 4`（注释说明默认每文件一个 worker 在 Windows 偶发假红，限制并发并保留默认 per-file 隔离，**禁止 `--no-isolate`**，否则 `vi.mock` 跨文件泄漏；Vitest 4+ 已移除 `poolOptions`，顶层 `maxWorkers` 才是有效上限）。
- `.md` 经自定义插件 `iflow-md-text` 以文本加载，镜像 esbuild 的 `loader: { ".md": "text" }` 契约；`vscode` 被别名到 `test/vscode-stub.ts`（`vitest.config.ts`）。
- 覆盖率 provider 为 `v8`，reporter `["text","lcov"]`，`include` 为 `src/**/*.ts`、`shared/**/*.ts`、`webview/src/**/*.{ts,tsx}`，`exclude` 为 `dist/**`、`node_modules/**`、`test/**`、`**/*.test.{ts,tsx}`、`**/*.d.ts`；阈值 lines 78 / functions 74 / statements 75 / branches 68（注释说明略低于实测基线 80.79 / 77.27 / 77.95 / 71.7）；CI 的覆盖率步骤额外加 `--testTimeout=20000`（`vitest.config.ts`、`.github/workflows/ci.yml`）。
- 声明与文案回归锁：`test/settings-declared.test.ts` 钉住全部 55 个 `iflow.*` 设置的结构完整性、两份 nls 键集合一致性与引用可达性（其 `ALL_KEYS` 快照见 `:41`，当前 55 项）；`test/qq-settings-declared.test.ts` 纵向钉住 9 个 `iflow.qq.*` 设置的精确契约值（两份 nls 与 `ALL_KEYS` 快照均需同步更新）；`test/prompt-language-contract.test.ts` 遍历 `prompts/index.ts` 的 `USER_VISIBLE_PROMPT_TEMPLATES`，校验每个用户可见模板的 `.md` 都含等价语言约束（三文件头注释 / 断言）。
- UI kit 回归锁：`test/ui-kit-guard.test.ts` 要求控件家族只存在于 `webview/src/components/ui.tsx`（原生 textarea 的唯一例外是 `components/Composer.tsx`），禁止组件里出现 `text-[Npx]` / `rounded-[Npx]` 任意值，并对 `p-[` / `gap-[` / `w-[` / `h-[` / `max-w-[` / `min-h-[` 任意尺寸工具类做「只减不增」棘轮（2026-11-28 审计上限 37 行）；`test/ui-kit-business-buttons.test.ts` 另钉住若干业务组件不再回退成手搓 `<button>`（两文件注释）。
- i18n 相关测试：`test/l10n-drift.test.ts` 校验两个生成产物可由单一源逐字节再生成；`test/l10n-key-coverage.test.ts` 用自写词法扫描器校验源码里每个字面量 `t()` / `l10n.t()` key 都在单一源登记且无死 key，扫描范围 `SCAN_DIRS = ["src","webview/src","shared"]`（`test/l10n-key-coverage.test.ts:25`），排除生成产物 `webview/src/i18n.ts`（`:27`）（两文件头注释）。

## 7. CI 与发布

仓库仅有两条 workflow，均只针对 `release` 分支；其他分支（含 `master`）不跑 CI / 发布（`README.md`「发布」、`.github/workflows/`）：

- `ci.yml`：`push` 与 `pull_request` 到 `release` 触发；`permissions: contents: read`、job `timeout-minutes: 30`；三平台矩阵 `ubuntu-latest` / `windows-latest` / `macos-latest`，`actions/setup-node@v4` 用 Node 22 + `cache: npm`；步骤顺序 `actions/checkout@v4` → `setup-node@v4` → `npm ci` → `npm run l10n:check` → `npm run typecheck` → `npm run lint:deps` → `npm audit --audit-level=high` → `npm run test:coverage -- --testTimeout=20000` → `Upload coverage report`（`actions/upload-artifact@v4`，产物名 `coverage-lcov-${{ matrix.os }}`，路径 `coverage/lcov.info`，`if: always()`、`if-no-files-found: warn`）→ `npm run build`（`.github/workflows/ci.yml`）。
- `release.yml`：`push` 到 `release` 与 `workflow_dispatch`（手动触发限制在 `refs/heads/release`）触发，`concurrency` 按 ref 串行且 `cancel-in-progress: false`，权限 `contents: write` + `id-token: write`，job `timeout-minutes: 30`；步骤顺序 `checkout@v4` → `setup-node@v4`（Node 22 + cache）→ `npm ci` → `l10n:check` → `typecheck` → `lint:deps` → `npm test` → `node scripts/read-changelog.mjs` → `Show resolved version` → 写版本 → `npm run package` → `gh release`（已存在 draft 时 `gh release upload --clobber` 后 `gh release edit --draft=false`；已发布时只刷新 asset；不存在时 `gh release create --target "$GITHUB_SHA"`）→ `npx --yes @vscode/vsce@4.1.1 publish --oidc --packagePath "iflow-harness-${{ steps.changelog.outputs.version }}.vsix"`（`.github/workflows/release.yml`）。
- 打包命令是 `vsce package --no-dependencies`，**不带** `--baseContentUrl` / `--baseImagesUrl`；`docs/**` 被 `.vscodeignore` 排除，README 图片在 Marketplace 预览中打不开是已知取舍；发布前若改过本机 `~/.iflow/` 默认规则，先 `npm run defaults:sync` 再提交（`README.md`「发布」、`.vscodeignore`、`scripts/vendor-cli.mjs`）。

## 8. 开发约定

1. **分层边界**：纯逻辑放 `shared/`（或 `src/acp/jsonrpc.ts`，协议层零 VSCode 依赖）；状态变更集中在 `shared/session-state.ts` 的 reducer，不在 `src/panel/panel.ts` 就地改 state（`README.md`「架构」、`shared/session-state.ts` 头注释）。
2. **新增 wire 消息**要同时更新 `shared/messages.ts` 的 `WebviewToHost` / `HostToWebview` 两侧联合类型；包内 `.md` 模板经 `prompts/index.ts` 汇总并被 esbuild / vitest 以 text 加载（`README.md`「开发与构建」、`shared/messages.ts` 头注释、`esbuild.mjs`、`vitest.config.ts`）。
3. **新增用户可见设置项**要同步 `package.nls.json` 与 `package.nls.zh-cn.json`，并在 `package.json` 的 `contributes.configuration.properties` 声明；同时更新 `test/settings-declared.test.ts` 的 `ALL_KEYS` 快照（当前 55 项；QQ 专项还要同步 `test/qq-settings-declared.test.ts` 的 9 项契约）（`README.md`「开发与构建」、两份 nls、两测试头注释）。
4. **构建前依赖**：跑 `npm run build` 前需 `npm ci`——`esbuild.mjs` 在 `node_modules/node-notifier/vendor` 缺失时直接抛错提示先 `npm ci`；`vendor/iflow-cli` 被 gitignore，缺失时底层 `resolveVendoredEntry` 抛 ``bundled iFlow CLI missing (expected ...)``（`src/acp/cli-locator.ts:87`），面板对用户显示「内核缺失，扩展包不完整，请重新安装：{0}」（`src/panel/panel.ts:9334`），这是刻意设计、无本机 CLI 兜底（`README.md`「开发与构建」、`esbuild.mjs`）。F5 调试前先 build 并至少跑一次 `npm run vendor:cli`。
5. **i18n 单一源**：`l10n/source.en.json` 是唯一源，生成 `l10n/bundle.l10n.en.json` 与 `webview/src/i18n.ts`（支持字符串值或 `{ host, webview }` 分目标覆盖）；后者头部注明 AUTO-GENERATED、勿手改，改源后跑 `npm run l10n:gen`。`npm run l10n:check` 生成到临时目录并做归一化换行后的比对，检测到漂移则非零退出，且已进 CI 闸门（`scripts/gen-l10n.mjs`、`package.json`、两份 workflow）。
6. **UI kit 收敛**：webview 的表单控件、按钮、下拉、开关、浮层统一收敛到 `webview/src/components/ui.tsx`；原生 form 控件的唯一例外是 `components/Composer.tsx` 的提示输入 textarea。组件里禁止 `text-[Npx]` / `rounded-[Npx]` 任意值，任意尺寸工具类只减不增——由 `test/ui-kit-guard.test.ts` 强制（`test/ui-kit-guard.test.ts`、`test/ui-kit-business-buttons.test.ts`）。
7. **打包边界**：`.vscodeignore` 排除 `src/**`、`shared/**`、`scripts/**`、`prompts/**`、`test/**`、`docs/**`、`webview/src/**`、`.iflow/**`、`.github/**`、`.vscode/**`、`UI/**`、`research/**`、`vendor/iflow-fork/**`、`webview/index.html`、`webview/vite.config.ts`、`webview/tsconfig.json`、根配置（`tsconfig.json`、`tsconfig.test.json`、`vitest.config.ts`、`knip.json`、`esbuild.mjs`、`.gitignore`、`.iflowignore`）、`dist/src/**`、`dist/shared/**`、`dist/acp/**`、`dist/prompts/**`、`dist/**/*.map`、`node_modules/**`、`coverage/**`、`*.log`、`*.vsix`、`m4-*.jpg`、`*.original`、`session-*.md`、`verify-*.png`、`.tmp-dump.mjs`、`.tmp-locate.mjs`、`.tmp-probe-window.mjs`、`.tmp-verify-window.mjs`、`verify-mcp.mjs`、`webview/preview*.log` / `webview/*.log`，并用 `[一-龥]*.md` 通配排除根目录中文命名 Markdown（刻意不用 `*.md`，以免误伤 README.md / CHANGELOG.md）；保留 `dist/extension.cjs`、`webview/dist/**`、`media/`、`l10n/`、README / LICENSE / package.json、`vendor/os-notify/`，以及 `vendor/iflow-cli/**`（其中 `node_modules/**` 由 `!vendor/iflow-cli/node_modules/**` 反向包含）；`AGENTS.md` 被明确列为排除项（注释 `Internal agent/contributor notes`），不进入 VSIX（`.vscodeignore`）。
8. **安全边界**：主会话只有 4 个编排工具（`super-agent` / `todo_write` / `todo_read` / `ask_user_question`），没有直接工具、也没有工具审批卡；未被自动放行的权限请求默认拒绝（`src/panel/panel.ts` 的 `rejectPermissionRequest`），超流体编排工具自动放行（`autoApproveSuperAgentTool`）。子会话执行类工具跑在本机真实 shell 且免审批，不提供沙箱隔离；QQ 远程审批在 QQ 侧完成（`src/qq/`）。扩展侧 `fs/read_text_file` / `fs/write_text_file` 回调的目录边界校验只封住协议层通道，不替代 OS 级隔离（`README.md`「安全与信任边界」）。API Key 只存 SecretStorage，不打日志。

<!-- iflow-harness:init-index:start -->
## 项目索引
@.iflow/index/root.md
<!-- iflow-harness:init-index:end -->

<!-- iflow-harness:knowledge:start -->
## 项目知识库
@.iflow/knowledge/index.md
<!-- iflow-harness:knowledge:end -->
