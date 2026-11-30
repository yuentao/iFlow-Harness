# AGENTS.md — iFlow Harness 项目说明

本文件供后续 AI 会话作为仓库上下文使用。以下事实均来自本仓库内的 `README.md`、`package.json`、`tsconfig.json`、`vitest.config.ts`、`esbuild.mjs`、`knip.json`、`shared/messages.ts`、`prompts/index.ts`、`scripts/gen-l10n.mjs`、`.gitignore`、`.vscodeignore` 与 `.github/workflows/ci.yml`。

## 1. 项目概述

`iflow-harness`（`package.json` 中 `displayName` 为 `%iflow.displayName%`，对应 `package.nls.json` 的 `iFlow Harness`；publisher `yuantao`）是一个 VSCode 扩展：通过 [ACP（Agent Client Protocol）](https://agentclientprotocol.com) 驱动仓库内置的分发版 CLI 子进程，以 NDJSON 分帧的 JSON-RPC 2.0 双向通信，在编辑器标签页里完成对话、工具审批、Diff 回退、轮级 Checkpoint 回滚、会话持久化与恢复。扩展要求 VSCode `^1.90.0`，入口为 `main: ./dist/extension.cjs`，`l10n: ./l10n`。

架构是三层单向数据流（`README.md`）：

```
webview/（React 投影）  ←── snapshot / blockPatch ←── shared/（纯 reducer） ←── ACP 事件 ──  src/（Extension Host）  ←── NDJSON ──  内置 CLI 子进程
webview/（用户操作）   ──→ WebviewToHost 消息 ──→ src/panel/panel.ts 路由 ──→ AcpClient 调用
```

- **状态只在 Extension Host**：`shared/session-state.ts` 的纯 reducer 处理所有 ACP 事件；`src/panel/store.ts` 节流快照并通过 `blockPatch` 增量下推。WebView 不跑协议逻辑、不持有会话真值。
- **执行体固定为内置 CLI**：默认源自仓库内 `vendor/iflow-fork` 快照，`scripts/vendor-cli.mjs` 生成 `vendor/iflow-cli`；`resolveVendoredEntry` 硬解析入口，缺失即报错，不探测本机 CLI、不回退 npm。
- **协议层零 VSCode 依赖**：`src/acp/jsonrpc.ts` 负责 NDJSON 分帧（8MB 帧上限）与 JSON-RPC 路由。

主要能力包括 Super Agent（下文称超流体）子会话编排、MCP、skills / 命令 / 子代理资产浏览、层级记忆与项目知识索引、QQ 远程渠道、模型元数据联网补全、轮级 Checkpoint 与逐块 Diff 审批。

**超流体编排**（`README.md`）：主会话是协调者，任务单层拆解给子会话，子会话不再派发下级。每个超流体 = 独立 CLI 进程（各带 cwd 与凭据）+ 独立 ACP 会话 + 独立 git worktree / 分支（`iflow/super/<slug>-<unique>`）。宿主免确认放行子会话权限，结束后串行合并；合并前用 `git merge-tree` 预演，不替主仓 commit / stash / 撤销改动。MCP 供超流体使用，主会话进程禁用 MCP、不带 MCP 工具。

**技术栈**（`package.json`）：TypeScript（strict，`module`/`moduleResolution` 为 `Node16`）、esbuild 打包 Extension Host、Vite 打包 Webview、React 19 + zustand 渲染面板、vitest 测试、knip 检查死代码 / 依赖、`@vscode/vsce` 打包 VSIX。

### 目录职责

| 目录 | 职责与证据 |
|---|---|
| `src/` | Extension Host 源码，`src/extension.ts` 是 esbuild 入口（`esbuild.mjs`）；`src/acp/` 为协议层，`src/panel/` 为面板路由与会话存储 |
| `webview/` | React Webview UI，`knip.json` 将 `webview/src/main.tsx` 列为 entry；`webview/src/i18n.ts` 由 l10n 脚本生成 |
| `shared/` | 宿主与 Webview 共享的纯逻辑与 wire 类型，如 `shared/session-state.ts`、`shared/messages.ts`（后者的文件头写明消息协议与投影模型） |
| `prompts/` | 模型提示词 `.md` 模板，`prompts/index.ts` 是唯一读取者；构建时以内联文本进入 bundle |
| `scripts/` | 构建 / 运维 `.mjs` 脚本（`generate-icon.mjs`、`gen-l10n.mjs`、`vendor-cli.mjs`、`harness.mjs`、`serve-webview.mjs` 等） |
| `l10n/` | `source.en.json`（唯一源）与生成的 `bundle.l10n.en.json` |
| `test/` | vitest 用例，`vitest.config.ts` 的 `include` 为 `test/**/*.test.{ts,tsx}` |
| `vendor/` | `iflow-fork` 是提交进仓库的源码快照；`iflow-cli` 是生成产物（`.gitignore` 忽略）；`vendor/os-notify/` 由 `esbuild.mjs` 从 `node-notifier` 拷贝通知二进制 |

## 2. 构建与运行

除 `npm ci` 为 npm 内置安装命令外，下表其余命令逐条取自 `package.json` 的 `scripts`（未作补充或臆造）：

| 命令 | 实义（`package.json` 原文） |
|---|---|
| `npm ci` | 安装依赖（非 `scripts` 条目，CI 与 `README.md` 均使用） |
| `npm run icon` | `node scripts/generate-icon.mjs` |
| `npm run l10n:gen` | `node scripts/gen-l10n.mjs` |
| `npm run l10n:check` | `node scripts/gen-l10n.mjs --check` |
| `npm run build` | `npm run l10n:check && npm run icon && tsc -p tsconfig.json && node esbuild.mjs && vite build webview` |
| `npm run webview:dev` | `vite build webview --watch`（watch） |
| `npm run webview:serve` | `node scripts/serve-webview.mjs`（静态服务 `webview/dist`） |
| `npm run typecheck` | `npm run typecheck:host && npm run typecheck:webview && npm run typecheck:test` |
| `npm run typecheck:host` | `tsc -p tsconfig.json --noEmit` |
| `npm run typecheck:webview` | `tsc -p webview/tsconfig.json --noEmit` |
| `npm run typecheck:test` | `tsc -p tsconfig.test.json --noEmit` |
| `npm test` | `vitest run`（单次，非 watch） |
| `npm run test:coverage` | `vitest run --coverage` |
| `npm run lint:deps` | `knip`（死代码 / 依赖检查，CI 闸门） |
| `npm run harness` | `node scripts/harness.mjs` |
| `npm run probe:memory` | `node test/fixtures/probe-memory.mjs` |
| `npm run probe:restore-concurrency` | `node test/fixtures/probe-restore-concurrency.mjs` |
| `npm run vendor:cli` | `node scripts/vendor-cli.mjs` |
| `npm run defaults:sync` | `node scripts/vendor-cli.mjs --sync-defaults` |
| `npm run package` | `npm run vendor:cli -- --force && npm run build && vsce package --no-dependencies` |

- **仓库中没有通用 `lint` 脚本**；只有 `lint:deps`（`knip`）。`typecheck` 三个子脚本均为 `--noEmit`。
- `esbuild.mjs` 将 `src/extension.ts` 打为 `dist/extension.cjs`（`format: "cjs"`，`external: ["vscode"]`，`platform: "node"`，`target: "node20"`，`minify: true`，`keepNames: true`，`sourcemap: true`，`loader: { ".md": "text" }`），并把 `node_modules/node-notifier/vendor` 下的通知二进制拷到 `vendor/os-notify/`。
- `README.md`：本地 F5 调试前必须先 `npm run build`（`main` 指向 `./dist/extension.cjs`，Webview 读 `webview/dist/index.html`），并至少跑一次 `npm run vendor:cli`。`npm run harness` 从构建中间产物导入，是 ACP 全流程冒烟测试与裁剪 CLI 验收手段。
- `knip.json` 声明工作区 entry 为 `webview/src/main.tsx` 与 `scripts/**/*.mjs`，project 覆盖 `src/**/*.ts`、`shared/**/*.ts`、`prompts/**/*.ts`、`webview/src/**/*.{ts,tsx,css}`、`scripts/**/*.mjs`，并 `ignoreDependencies: ["node-notifier"]`。

## 3. 开发约定

- **TypeScript**：`tsconfig.json` 开启 `strict`、`noUncheckedIndexedAccess`、`noUnusedLocals`，`target: ES2022`，`module`/`moduleResolution: Node16`，`include: ["src", "shared", "prompts"]`。`README.md` 说明协议层 import 一律带 `.js` 扩展名。
- **测试命名**：用例位于 `test/`，按 `*.test.ts` / `*.test.tsx` 命名（由 `vitest.config.ts` 的 `include` 约束），另有 `tsconfig.test.json` 供 `typecheck:test`。
- **共享逻辑放 `shared/`**：宿主与 Webview 的 wire 消息集中在 `shared/messages.ts`；`README.md` 要求新增 wire 消息时同时更新该文件两侧的联合类型。
- **提示词是 Markdown 模板**：`prompts/*.md` 由 `prompts/index.ts` 以 `{{placeholders}}` 填充，是唯一读取者；`.md` 在构建时按文本内联进 `dist/extension.cjs`（esbuild loader），vitest 用 `vitest.config.ts` 里的 `iflow-md-text` 插件镜像该契约。模板缺失或占位符未填会直接抛错。`system-prompt` 与 `system-prompt-child` 两个模板必须真实落盘，供 CLI 的 `IFLOW_SYSTEM_MD` 指向。
- **l10n 双文件结构**：`scripts/gen-l10n.mjs` 以 `l10n/source.en.json` 为唯一源，生成 `l10n/bundle.l10n.en.json`（VSCode 运行时）与 `webview/src/i18n.ts`（Webview `t()`）；`npm run l10n:gen` 重新生成，`npm run l10n:check` 检测漂移。中文为源语言，英文条目可为 `{ "host": ..., "webview": ... }` 分目标覆盖。
- **Webview 与 Extension Host 通过消息通信**：`shared/messages.ts` 文件头明确“Extension Host owns the full session state; the WebView is a projection that receives throttled snapshots”，用户操作以 `WebviewToHost` 消息经 `src/panel/panel.ts` 路由到 `AcpClient`。
- **新增设置项**：`README.md` 要求同步 `package.nls.json` 与 `package.nls.zh-cn.json`，两者的 key 来自 `package.json` 的 `contributes.configuration.properties`。
- **版本与发布**：`README.md` 说明 `CHANGELOG.md` 顶部与 `package.json` 的 `version` 双处同步；打包为 `vsce package --no-dependencies`（不带 `--baseContentUrl` / `--baseImagesUrl`），`docs/**` 被 `.vscodeignore` 排除。
- **CI**：`.github/workflows/ci.yml` 只对 `release` 分支（push 与 PR）触发，三平台矩阵（ubuntu / windows / macos），步骤为 `npm ci` → `npm run l10n:check` → `npm run typecheck` → `npm run lint:deps` → `npm audit --audit-level=high` → `npm run test:coverage -- --testTimeout=20000` → `npm run build`；`master` 不跑 CI。
- **`AGENTS.md` 不进 VSIX**：`.vscodeignore` 将 `AGENTS.md` 与 `[一-龥]*.md` 明确列为内部说明文件并排除。

## 4. 测试与验证

- 运行单次测试用 `npm test`（`vitest run`）；覆盖率用 `npm run test:coverage`（`vitest run --coverage`）；CI 在覆盖率步骤追加 `--testTimeout=20000`（见 `ci.yml`）。
- 配置文件位置：根 `vitest.config.ts`（用例匹配、插件、别名、超时、并发、覆盖率阈值）与 `tsconfig.test.json`（测试的 typecheck）。
- `vitest.config.ts` 细节：`testTimeout` / `hookTimeout` 均为 `10_000`；`maxWorkers: 4`；`vscode` 通过别名映射到 `test/vscode-stub.ts`；覆盖率 provider 为 `v8`，reporter 为 `["text", "lcov"]`，`include` 覆盖 `src/**/*.ts`、`shared/**/*.ts`、`webview/src/**/*.{ts,tsx}`，阈值 `lines: 78`、`functions: 74`、`statements: 75`、`branches: 68`。
- 类型检查用 `npm run typecheck`（host / webview / test 三段 `--noEmit`）；依赖死代码检查用 `npm run lint:deps`（`knip`）；ACP 全流程冒烟用 `npm run harness`（需先 build）。

## 5. 注意事项 / 坑（有本仓库证据）

- `vendor/iflow-cli` 由 `.gitignore` 的 `vendor/*` 忽略、由 `.vscodeignore` 排除源码快照；`README.md` 明确缺失时扩展报“内置 CLI 缺失”，没有本机 CLI 兜底。
- `esbuild.mjs` 在缺少 `node_modules/node-notifier/vendor` 时直接抛错并要求“run `npm ci` before `npm run build`”；`knip.json` 用 `ignoreDependencies: ["node-notifier"]` 是因为该依赖只用来提供通知二进制。
- `vitest.config.ts` 注释说明：`maxWorkers: 4` 是为规避 Windows 上默认每文件一个 worker（约 249 个）导致的偶发 worker 启动超时假红；禁止 `--no-isolate`，否则 `vi.mock` 会跨文件泄漏；全局超时保持 10s 以兼顾冷启动与快速失败。
- `ci.yml` 注释说明 v8 插桩会拖慢少量计时敏感用例，因此只在 CI 覆盖率步骤放宽超时到 20000ms，`vitest.config.ts` 中的 `10000ms` 不变。
- `README.md` 提醒：内核执行类工具运行在本机真实 shell，审批卡不是沙箱；扩展侧 `fs/read_text_file` / `fs/write_text_file` 的目录边界校验只封住协议层通道。

未在仓库中找到与“通用 lint 脚本”或“PowerShell `&&` 兼容处理”相关的证据，因此本文件不作此类断言。
