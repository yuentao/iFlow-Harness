# AGENTS.md — iFlow Harness 仓库协作约定

本文件归纳本仓库自身的开发事实，供在本仓库内工作的 AI 代理与贡献者参考。每条结论后给出仓库内的证据文件（路径 / 命令 / 配置键）；证据不足处明确标注「未找到依据」。

## 1. 项目定位

- 这是一个 VSCode 扩展，包名 `iflow-harness`（`package.json` 的 `name` / `displayName` / `version`，当前 `3.14.0`），激活事件 `onStartupFinished`，入口 `./dist/extension.cjs`（`package.json`）。
- 用途：把 iFlow 内核的 agent 能力图形化接入编辑器——通过 ACP（Agent Client Protocol）驱动内置裁剪 CLI 子进程，以 NDJSON 分帧的 JSON-RPC 2.0 双向通信，在编辑器标签页完成对话、工具审批、Diff 回退、轮级回滚、会话持久化与恢复。**会话状态只保存在 Extension Host，面板是它的投影**（`README.md` 开头「架构」段）。
- 前置条件：VSCode `^1.90.0`（`package.json` 的 `engines.vscode`）；无需单独安装 iFlow CLI——执行体固定为随包分发的内置裁剪 CLI，缺失即报错；需要可用的 OpenAI 兼容 API 端点（baseUrl + apiKey + modelName）（`README.md`「前置要求」）。
- 版本唯一来源是 `CHANGELOG.md` 顶部的 `## [x.y.z]` 段：release 流程读取版本与摘要写入 `package.json`（`CHANGELOG.md` 首部、`scripts/read-changelog.mjs`、`.github/workflows/release.yml` 的 `Write version into package.json` 步骤）。新增版本必须同时更新两处再提交（`README.md`「发布」）。

## 2. 技术栈

- 语言与编译：TypeScript strict，Node16 模块解析 + `noUncheckedIndexedAccess` + `noUnusedLocals`（`tsconfig.json`）；ES2022 target（`tsconfig.json`）；宿主 bundle target `node20`（`esbuild.mjs`）。package.json 为 `"type": "module"`，故 esbuild 输出 CJS 时用 `.cjs` 扩展名（`package.json`、`esbuild.mjs` 注释）。TypeScript 版本由 `devDependencies.typescript` 声明（`package.json`）。
- 前端：React + react-dom、zustand、lucide-react、marked + highlight.js + mermaid + dompurify（`package.json` 的 `dependencies`）；Vite + Tailwind CSS + `@vitejs/plugin-react`（`package.json` 的 `devDependencies`，`webview/vite.config.ts` 存在，`knip.json` 的 `vite.config` 指向它）。
- 协议：ACP + NDJSON 分帧 JSON-RPC 2.0，单帧上限 8MB——`NdjsonParser.MAX_BUFFER_BYTES = 8 * 1024 * 1024`（`src/acp/jsonrpc.ts`）。协议层零 VSCode 依赖（`README.md`「架构」；`src/acp/jsonrpc.ts`）。
- 测试：vitest 5 + jsdom + `@vitest/coverage-v8`（`package.json` 的 `devDependencies`、`vitest.config.ts`）。
- 依赖治理与打包：knip 6（`package.json`、`knip.json`）；esbuild 0.28（`esbuild.mjs`）；`@vscode/vsce`（`package.json`、`.github/workflows/release.yml`）。

## 3. 命令（以 `package.json` 的 `scripts` 为准）

下表命令均逐字存在于 `package.json` 的 `scripts` 字段：

| 命令 | 实际脚本 | 用途 |
|---|---|---|
| `npm run build` | `npm run l10n:check && npm run icon && tsc -p tsconfig.json && node esbuild.mjs && vite build webview` | 完整构建宿主 + webview（`package.json`） |
| `npm run typecheck` | `npm run typecheck:host && npm run typecheck:webview && npm run typecheck:test` | 三段类型检查，全部 `--noEmit`（`package.json`；分别用 `tsconfig.json`、`webview/tsconfig.json`、`tsconfig.test.json`） |
| `npm test` | `vitest run` | 单次测试，非 watch（`package.json`） |
| `npm run test:coverage` | `vitest run --coverage` | 覆盖率测试（`package.json`） |
| `npm run lint:deps` | `knip` | 死代码 / 依赖检查，CI 闸门（`package.json`、`knip.json`、`.github/workflows/ci.yml`） |
| `npm run l10n:gen` | `node scripts/gen-l10n.mjs` | 由单一源生成英文 i18n 产物（`package.json`、`scripts/gen-l10n.mjs`） |
| `npm run l10n:check` | `node scripts/gen-l10n.mjs --check` | 检测 i18n 漂移，非零退出（`package.json`、`scripts/gen-l10n.mjs`） |
| `npm run webview:dev` | `vite build webview --watch` | webview 增量构建（`package.json`） |
| `npm run webview:serve` | `node scripts/serve-webview.mjs` | 静态服务 webview/dist（`package.json`、`README.md` 记为默认 `127.0.0.1:8791`） |
| `npm run harness` | `node scripts/harness.mjs` | 驱动真实 CLI 跑 ACP 全流程，需先 build（`package.json`、`README.md`） |
| `npm run vendor:cli` | `node scripts/vendor-cli.mjs` | 从 `vendor/iflow-fork` 快照生成 `vendor/iflow-cli`（`package.json`、`README.md`） |
| `npm run defaults:sync` | `node scripts/vendor-cli.mjs --sync-defaults` | 同步默认规则到 `scripts/iflow-defaults/`（`package.json`、`scripts/iflow-defaults/` 存在） |
| `npm run package` | `npm run vendor:cli -- --force && npm run build && vsce package --no-dependencies` | 打包 VSIX（`package.json`） |
| `npm run icon` | `node scripts/generate-icon.mjs` | 生成图标（`package.json`） |
| `npm run probe:memory` / `npm run probe:restore-concurrency` | `node test/fixtures/probe-memory.mjs` / `node test/fixtures/probe-restore-concurrency.mjs` | 探针脚本（`package.json`；`test/fixtures/` 下两文件存在） |

安装依赖用 `npm ci`（`README.md`「开发与构建」、两份 workflow 的 `Install dependencies` 步骤）。

关于「运行」：`package.json` 的 `scripts` **没有** `dev` / `start` 脚本，未找到独立的宿主启动 npm 脚本（依据：`package.json` 的 `scripts` 全量列表）。宿主调试走 VSCode F5，但必须先 `npm run build` 并至少跑一次 `npm run vendor:cli`（`README.md`「开发与构建」）；webview 单独联调用 `webview:dev` / `webview:serve`（`package.json`）。

CI / 发布流水线（依据 `.github/workflows/ci.yml`、`.github/workflows/release.yml`）：

- `ci.yml`：仅 `release` 分支的 push 与 PR 触发，三平台矩阵（ubuntu / windows / macos），Node 22；步骤顺序 `npm ci` → `npm run l10n:check` → `npm run typecheck` → `npm run lint:deps` → `npm audit --audit-level=high` → `npm run test:coverage -- --testTimeout=20000` → `npm run build`。
- `release.yml`：仅 `release` 分支 push 与手动触发；`npm ci` → `l10n:check` → `typecheck` → `lint:deps` → `npm test` → `node scripts/read-changelog.mjs` → 写版本 → `npm run package` → `gh release` → `@vscode/vsce publish --oidc`。

## 4. 高层架构与关键目录

三层单向数据流（`README.md`「架构」）：

```
webview/（React 投影）  ←── snapshot / blockPatch ←── shared/（纯 reducer） ←── ACP 事件 ──  src/（Extension Host）  ←── NDJSON ──  内置 CLI 子进程
webview/（用户操作）   ──→ WebviewToHost 消息 ──→ src/panel/panel.ts 路由 ──→ AcpClient 调用
```

- `src/` — Extension Host 宿主进程：`extension.ts` 入口；`src/acp/` 放 ACP 客户端与 JSON-RPC（`client.ts`、`jsonrpc.ts`、`protocol.ts`、`auth.ts` 等）；`src/panel/` 放面板宿主、消息路由、store、Checkpoint、会话持久化、超流体宿主、工作区根等（`panel.ts`、`store.ts`、`checkpoint-service.ts`、`session-persistence.ts`、`super-agent-host.ts`、`worktree.ts` 等）；`src/memory/` 记忆、知识库与整理；`src/qq/` QQ 远程渠道；`src/skills/`、`src/assets/` 资产（目录清单）。
- `shared/` — Host 与 WebView 共用的纯逻辑与类型层：`session-state.ts` 是处理所有 ACP 事件的纯 reducer（文件头注释：`Pure session-state reducer… WebView never runs protocol logic`），`messages.ts` 定义 Host ↔ WebView wire 消息类型，另有 `hunks.ts`、`context-window.ts`、`super-*` 等（目录清单）。
- `webview/` — React 面板投影：`src/main.tsx` 入口、`src/store.ts`、`src/components/`、`src/i18n.ts`（生成产物）、`vite.config.ts`、独立 `tsconfig.json`。WebView 不跑协议逻辑、不持有会话真值（`README.md`「架构」、`shared/session-state.ts` 头注释）。
- `prompts/` — 以 `.md` 存放的提示词模板 + `index.ts` 汇总；esbuild 以 `loader: { ".md": "text" }` 内联进 `extension.cjs`，`.vscodeignore` 排除 `prompts/**`（`esbuild.mjs`、`.vscodeignore`）。
- `test/` — vitest 用例（`vitest.config.ts` 的 `include: ["test/**/*.test.{ts,tsx}"]`）、`test/fixtures/` 探针脚本、`test/vscode-stub.ts`（`vitest.config.ts` 把 `vscode` 别名指向它）。
- `scripts/` — 构建 / 发布辅助 `.mjs`：`gen-l10n.mjs`、`generate-icon.mjs`、`harness.mjs`、`read-changelog.mjs`、`serve-webview.mjs`、`vendor-cli.mjs`、`iflow-defaults/`（目录清单）。
- `l10n/` — 英文 i18n 单一源 `source.en.json` 与生成产物 `bundle.l10n.en.json`；中文为源语言（`scripts/gen-l10n.mjs` 头注释）。
- `vendor/` — `iflow-fork` 快照（源）与由 `npm run vendor:cli` 生成的 `iflow-cli`（gitignore，随包分发）；`esbuild.mjs` 另在构建时从 node-notifier 复制生成 `vendor/os-notify/`（依据：`README.md`「开发与构建」、`esbuild.mjs`）。
- `docs/` — 文档与截图，被 `.vscodeignore` 排除（`.vscodeignore`）。
- `.github/workflows/` — `ci.yml`、`release.yml`（目录清单）。

## 5. 开发约定

1. **测试用 vitest**（`vitest.config.ts`、`package.json` 的 `scripts.test`）：`include` 为 `test/**/*.test.{ts,tsx}`；`testTimeout` / `hookTimeout` 均为 10000ms；`maxWorkers: 4` 且保留 per-file 隔离（注释明确禁止 `--no-isolate`，否则 `vi.mock` 跨文件泄漏）；`.md` 经自定义插件以文本加载，镜像 esbuild 的 text loader 契约；`vscode` 被别名到 `test/vscode-stub.ts`。覆盖率 provider 为 v8，`include` 覆盖 `src/**/*.ts`、`shared/**/*.ts`、`webview/src/**/*.{ts,tsx}`，阈值 lines 78 / functions 74 / statements 75 / branches 68；CI 额外加 `--testTimeout=20000`（`.github/workflows/ci.yml`）。
2. **i18n 单一源与生成脚本**（`scripts/gen-l10n.mjs`、`package.json` 的 `l10n:gen` / `l10n:check`）：`l10n/source.en.json` 是唯一源，生成 `l10n/bundle.l10n.en.json` 与 `webview/src/i18n.ts`；后者头部注明 AUTO-GENERATED、勿手改，改源后跑 `npm run l10n:gen`。`npm run l10n:check` 检测到漂移则非零退出，且已进 CI 闸门。`test/l10n-drift.test.ts` 校验两个产物逐字节可再生成；`test/l10n-key-coverage.test.ts` 用自写词法扫描器校验：源码里每个字面量 `t()` / `l10n.t()` key 都在单一源登记，且源里无死 key，扫描范围为 `src`、`webview/src`、`shared` 并排除生成的 `i18n.ts`。
3. **新增用户可见设置项**要同步 `package.nls.json` 与 `package.nls.zh-cn.json`（`README.md`「开发与构建」；两文件存在）。**新增 wire 消息**要同时更新 `shared/messages.ts` 两侧联合类型（`README.md`「开发与构建」；`shared/messages.ts` 头注释说明其为 Host ↔ WebView 类型安全协议）。
4. **构建前依赖**：跑 `npm run build` 前需 `npm ci`——`esbuild.mjs` 在 `node_modules/node-notifier/vendor` 缺失时直接抛错提示先 `npm ci`；`vendor/iflow-cli` 被 gitignore，缺失时扩展报「内置 CLI 缺失」，这是刻意设计、无本机 CLI 兜底（`README.md`「开发与构建」）。F5 调试前先 build 并至少跑一次 `npm run vendor:cli`（`README.md`）。
5. **发布流程**（`README.md`「发布」、`.github/workflows/release.yml`）：`CHANGELOG.md` 顶部与 `package.json` 的 `version` 双处同步；打包命令是 `vsce package --no-dependencies`，不带 `--baseContentUrl` / `--baseImagesUrl`；`docs/**` 被 `.vscodeignore` 排除，README 图片在 Marketplace 预览中打不开是已知取舍；改过默认规则后先 `npm run defaults:sync` 再提交。
6. `AGENTS.md` 被 `.vscodeignore` 明确列为排除项，不进入 VSIX（`.vscodeignore` 注释：Internal agent/contributor notes）。
