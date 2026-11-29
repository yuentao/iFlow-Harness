# AGENTS.md — iFlow Harness 仓库协作约定

> 本文件只记录**本仓库自身文件可证实**的工程事实，供后续 AI 协作使用。证据路径均相对仓库根。仓库原先没有 AGENTS.md，本文为新建。

## 1. 项目用途与定位

- VS Code 扩展「iFlow Harness for VSCode」（displayName 心流·驭光）：把 iFlow 内核的 agent 能力通过 [ACP（Agent Client Protocol）](https://agentclientprotocol.com) 接入编辑器，以 NDJSON 分帧的 JSON-RPC 2.0 驱动随包分发的裁剪 CLI 子进程，在独立编辑器标签页完成对话、工具审批、Diff 逐块回退、轮级 Checkpoint 回滚、会话持久化/恢复、超流体（多子会话）协作与 QQ 远程渠道。（证据：README.md 开头与「架构」「亮点」节；package.json 的 `name` / `displayName` / `contributes.chatParticipants` / `main`）
- **会话真值只存在于 Extension Host**：`shared/session-state.ts` 的纯 reducer 处理所有 ACP 事件，`src/panel/store.ts` 节流快照并以 `blockPatch` 增量下推；WebView 不跑协议逻辑、不持有会话真值，只渲染快照。（证据：README.md「架构」节；`shared/session-state.ts` 与 `shared/messages.ts` 头注释；`src/panel/panel.ts:3`、`src/panel/panel.ts:2535-2536`）
- **执行体固定为内置裁剪 CLI**：`vendor/iflow-cli` 为随包产物，`resolveVendoredEntry` 硬解析入口，缺失即报错；不探测系统可执行文件、不回退 npm 或本机 CLI。（证据：README.md「架构」「前置要求」节；`scripts/vendor-cli.mjs` 头注释；`src/acp/cli-locator.ts` 由 harness 脚本导入使用）

## 2. 技术栈（以 package.json 实际依赖为准）

- 宿主：VS Code 扩展，`engines.vscode: ^1.90.0`，`activationEvents: ["onStartupFinished"]`，`main: ./dist/extension.cjs`，`"type": "module"`（故宿主 bundle 输出为 `.cjs`）。（证据：package.json；esbuild.mjs 头注释）
- 语言/编译：TypeScript `^7.0.2`，strict、`noUncheckedIndexedAccess`、`noUnusedLocals`；宿主 `module/moduleResolution: Node16`（import 一律带 `.js` 扩展名），测试配置覆盖为 `ESNext`/`Bundler` 并开启 `jsx: react-jsx`。（证据：tsconfig.json；tsconfig.test.json；README.md「架构」节）
- 打包：esbuild `^0.28.2` 打包 Extension Host（`esbuild.mjs`，CJS / node20 / minify / keepNames / sourcemap，`loader: { ".md": "text" }`，并把 `node-notifier` 的通知二进制拷到 `vendor/os-notify`）；Vite `^8.4.0` + `@vitejs/plugin-react` `^6.1.1` + `@tailwindcss/vite` `^4.3.3` 构建 webview（`webview/vite.config.ts`，输出 `webview/dist`，含按 vendor 拆 chunk）。（证据：package.json#devDependencies；esbuild.mjs；webview/vite.config.ts）
- 前端：React `^19.2.8` / react-dom、zustand `^5.0.15`；运行时还有 marked、highlight.js、dompurify、mermaid、lucide-react、gpt-tokenizer、ws。（证据：package.json#dependencies）
- 测试/检查：vitest `^5.0.0` + jsdom `^30.0.1` + `@vitest/coverage-v8` `^5.0.0`；依赖死代码检查 knip `^6.37.0`；打包 `@vscode/vsce` `^4.1.1`。（证据：package.json#devDependencies；vitest.config.ts；knip.json）
- **未找到证据**：代码风格 lint（如 ESLint）的脚本或配置文件——根目录列表与 `package.json#scripts` 均无；本仓库的“lint”仅指 `lint:deps`（knip）。

## 3. 构建 / 测试 / lint / 类型检查命令（全部出自 `package.json#scripts`，未摘录命令不得臆造）

| 类别 | 命令 | 脚本原文（`package.json#scripts`） |
|---|---|---|
| 安装 | `npm ci` | 由 README.md「开发与构建」节与 `.github/workflows/ci.yml` 指定（scripts 中无 install 项） |
| 类型检查 | `npm run typecheck` | `npm run typecheck:host && npm run typecheck:webview && npm run typecheck:test`；三项分别为 `tsc -p tsconfig.json --noEmit`、`tsc -p webview/tsconfig.json --noEmit`、`tsc -p tsconfig.test.json --noEmit` |
| 测试 | `npm test` | `vitest run`（单次、非 watch） |
| 覆盖率 | `npm run test:coverage` | `vitest run --coverage` |
| lint（依赖） | `npm run lint:deps` | `knip` |
| lint（风格） | 无 | 未找到证据 |
| 构建 | `npm run build` | `npm run l10n:check && npm run icon && tsc -p tsconfig.json && node esbuild.mjs && vite build webview` |
| 打包 | `npm run package` | `npm run vendor:cli -- --force && npm run build && vsce package --no-dependencies` |
| webview 增量构建 | `npm run webview:dev` | `vite build webview --watch` |
| webview 静态服务 | `npm run webview:serve` | `node scripts/serve-webview.mjs` |
| 内置 CLI 生成 | `npm run vendor:cli` | `node scripts/vendor-cli.mjs` |
| 默认规则同步 | `npm run defaults:sync` | `node scripts/vendor-cli.mjs --sync-defaults` |
| ACP 全流程冒烟 | `npm run harness` | `node scripts/harness.mjs` |
| l10n 单一源校验 / 生成 | `npm run l10n:check` / `npm run l10n:gen` | `node scripts/gen-l10n.mjs --check` / `node scripts/gen-l10n.mjs` |
| 图标生成 | `npm run icon` | `node scripts/generate-icon.mjs` |
| 探针 | `npm run probe:memory` / `npm run probe:restore-concurrency` | `node test/fixtures/probe-memory.mjs` / `node test/fixtures/probe-restore-concurrency.mjs` |

- `npm run harness` 从构建中间产物 `dist/src/...` 导入，需先 build；它用真实 CLI 跑 initialize → newSession → prompt → dispose，禁止工具调用，凭据可选。（证据：`scripts/harness.mjs` 头注释与 import）
- CI 质量闸门只对 `release` 分支（push 与 PR）触发：`npm ci` → `l10n:check` → `typecheck` → `lint:deps` → `npm audit --audit-level=high` → `test:coverage -- --testTimeout=20000` → `build`，三平台矩阵。`master` 不跑 CI。（证据：`.github/workflows/ci.yml`；README.md「发布」节）

## 4. 高层架构

- **`src/`（Extension Host，主进程）**：`src/extension.ts` 是 `activate` 入口，注册全部命令与 `@iflow` chat participant，做 warmStart、终端记录器挂载与设置漂移提醒。`src/acp/` 是协议与 CLI 集成层（`jsonrpc.ts` NDJSON 分帧与 JSON-RPC 路由、`client.ts`、`auth.ts`、`cli-locator.ts`、`models-query.ts`、`mcp-broker.ts`、`web-search.ts`、`os-notify.ts` 等）；`src/panel/` 是面板宿主（`panel.ts` 消息路由与 ACP 调用、`store.ts` 快照节流、`session-persistence.ts`/`session-restore.ts`、`checkpoint-service.ts`、`super-agent*.ts`、`qq*.ts`、`tool-diff-service.ts` 等）；另有 `src/memory/`、`src/assets/`、`src/skills/`、`src/qq/`。（证据：`src/extension.ts`；`src/acp/`、`src/panel/` 目录列表；README.md「架构」节）
- **`shared/`（无 UI 的纯逻辑与 wire 类型）**：宿主与测试共用，含 `session-state.ts` 纯 reducer、`messages.ts`（HostToWebview / WebviewToHost 消息协议）、`context-window.ts`、`checkpoints.ts`、`hunks.ts`、`super-*.ts`、`qq-*.ts`、`skill-scan.ts` 等。`tsconfig.json` 将 `src`、`shared`、`prompts` 一起编译。（证据：`shared/` 目录列表；`shared/messages.ts`；`shared/session-state.ts`；tsconfig.json#include）
- **`webview/`（React 投影）**：`src/main.tsx` 入口，`src/App.tsx`、`src/store.ts`、`src/i18n.ts`、`src/host-message-bus.ts`、`src/components/`、`src/assets/`、`src/styles.css`；`host-message-bus.ts` 是**唯一的 Host→Webview 消息入口**（单 `window` message 监听器，先入 store 再按类型分发），`vite.config.ts` 定义构建产物与 vendor 拆包，`tsconfig.json` 独立类型检查。（证据：`webview/src/` 与 `webview/` 目录列表；`webview/src/host-message-bus.ts` 头注释；`webview/vite.config.ts`；`webview/tsconfig.json`）
- **通信方式**：下行 = ACP 事件 → `shared/session-state.ts` reducer → `src/panel/store.ts` 节流快照 / `blockPatch` → webview；上行 = webview 的 `WebviewToHost` 消息 → `src/panel/panel.ts` 的 `onDidReceiveMessage` → `handleWebviewMessage` → AcpClient 调用。协议类型集中在 `shared/messages.ts`。（证据：README.md「架构」节；`src/panel/panel.ts:3,2535-2536,2827`；`webview/src/host-message-bus.ts`；`shared/messages.ts`）
- **`prompts/`**：`.md` 提示词模板 + `index.ts` 加载器 + `md.d.ts` 声明；esbuild 以 `".md": "text"` 把模板内联进宿主 bundle，不随 VSIX 发可读模板文件。（证据：`prompts/` 目录列表；esbuild.mjs 注释；`.vscodeignore`；`webview/tsconfig.json` 注释）
- **`l10n/` 与清单文案**：`l10n/source.en.json` 是英文文案单一源，`scripts/gen-l10n.mjs` 生成 `l10n/bundle.l10n.en.json`（VS Code 运行时）与 `webview/src/i18n.ts`（自动生成、勿手改）；`package.nls.json` / `package.nls.zh-cn.json` 承载扩展清单的展示文案。（证据：`l10n/` 目录列表；`scripts/gen-l10n.mjs` 头注释；根目录文件列表；README.md「开发与构建」节）
- **`scripts/`**：`gen-l10n.mjs`、`generate-icon.mjs`、`harness.mjs`、`serve-webview.mjs`、`vendor-cli.mjs`、`read-changelog.mjs` 与 `iflow-defaults/`；`vendor-cli.mjs` 默认从提交的 `vendor/iflow-fork` 快照生成 `vendor/iflow-cli`。（证据：`scripts/` 目录列表；`scripts/harness.mjs`；`scripts/vendor-cli.mjs`）
- **`test/`**：vitest 用例（`test/**/*.test.{ts,tsx}`）、`vscode-stub.ts`、fixtures 与探针脚本；`vendor/` 含 fork 快照、生成产物与通知二进制；`docs/`、`media/` 存文档图片与图标；`.github/workflows/` 存 CI/发布流程。（证据：根目录与 `test/`、`webview/`、`scripts/` 目录列表；`test/context-window.test.ts`、`test/composer-enhance.test.tsx`；`.github/workflows/ci.yml`）

## 5. 关键开发约定（每条附证据）

1. **测试**：vitest，`include: ["test/**/*.test.{ts,tsx}"]`；React 组件测试用文件首行 `// @vitest-environment jsdom`；`vscode` 模块被 alias 到 `test/vscode-stub.ts`；自定义插件把 `.md` 当文本加载，与 esbuild 的 loader 契约对齐；`maxWorkers: 4`、`testTimeout`/`hookTimeout` 为 10s；v8 覆盖率阈值 lines 78 / functions 74 / statements 75 / branches 68，CI 另以 `--testTimeout=20000` 放宽。（证据：vitest.config.ts；`test/composer-enhance.test.tsx:1`；`.github/workflows/ci.yml`）
2. **i18n**：中文 `t()` 键为源语言；宿主用 `vscode.l10n.t`，webview 用 `webview/src/i18n.ts` 的 `t()`；改英文文案先改 `l10n/source.en.json`，再跑 `npm run l10n:gen`，`npm run l10n:check` 防漂移；新增用户可见设置项要同步 `package.nls.json` 与 `package.nls.zh-cn.json`。（证据：`scripts/gen-l10n.mjs` 头注释；`l10n/` 与 `webview/src/i18n.ts`；README.md「开发与构建」节）
3. **wire 协议**：新增消息必须同时更新 `shared/messages.ts` 中 `HostToWebview` 与 `WebviewToHost` 两侧联合类型。（证据：README.md「开发与构建」节；`shared/messages.ts`）
4. **构建产物**：`dist/extension.cjs` 是宿主 bundle；tsc 中间产物在 `dist/src`、`dist/shared`、`dist/acp`、`dist/prompts`；webview 产物在 `webview/dist`（vite `outDir: "dist"`）；esbuild 另生成 `vendor/os-notify`；`vendor/iflow-cli` 被 gitignore、缺失即报错，F5 调试前须 `npm run vendor:cli` 且 `npm run build`（`main` 指向 `./dist/extension.cjs`，webview 读 `webview/dist/index.html`）；`dist/**/*.map` 不进 VSIX。（证据：esbuild.mjs；webview/vite.config.ts；`.vscodeignore`；README.md「开发与构建」节）
5. **版本与发布**：`CHANGELOG.md` 顶部 `## [x.y.z]` 是版本唯一来源，与 `package.json` 的 `version` 双处同步；`ci.yml` / `release.yml` 仅针对 `release` 分支；打包为 `vsce package --no-dependencies`，刻意不带 `--baseContentUrl` / `--baseImagesUrl`，`docs/**` 被 `.vscodeignore` 排除，README 图片在 Marketplace 预览打不开是已知取舍。（证据：README.md「发布」节；`.github/workflows/ci.yml`；`.vscodeignore`）
6. **安全边界**：API Key 只存 VS Code SecretStorage（不落盘明文、不打日志）；审批默认拒绝、5 分钟超时自动拒答；内核执行类工具运行在真实 shell，审批卡不是沙箱，超流体免确认同样不是沙箱；扩展侧 `fs/read_text_file` / `fs/write_text_file` 回调做目录边界校验。（证据：README.md「亮点」节与文末「安全与信任边界」）
7. **本文件不进发布包**：`.vscodeignore` 明确排除 `AGENTS.md`，将其归为内部 agent/contributor notes，不随 VSIX 分发。（证据：`.vscodeignore`）
