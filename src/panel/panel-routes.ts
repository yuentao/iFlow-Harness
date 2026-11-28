/**
 * Webview → Host 消息路由表（表驱动）。
 *
 * 背景：面板的消息路由原是「顶层 switch 按域分组 → 4 个分域方法各自再 switch」
 * 的双列表结构，新增一条消息必须同时改两处，漏一处就静默丢弃。本表把
 * 「某个 wire 类型交给哪个域」收拢成唯一来源，并由 `satisfies` + `never`
 * 断言保证与 shared/messages.ts 的 WebviewToHost 全部 type 一一对应。
 *
 * 这是纯类型/数据模块：不 import vscode。handler 只做「把 msg 交给某个域」
 * 或「按原样告警未知类型」，原本的参数取用与处理逻辑仍留在各分域方法内部，
 * 因而行为与改造前完全一致。
 */
import type { WebviewToHost } from "../../shared/messages.js";

/**
 * 域分派上下文：由 ChatPanel 注入，避免路由表反向依赖 panel.ts 的私有成员。
 * 每个方法对应改造前顶层 switch 的一个 case 分组。
 */
export interface WebviewRouteCtx {
  session(msg: WebviewToHost): Promise<void>;
  approval(msg: WebviewToHost): Promise<void>;
  superAgent(msg: WebviewToHost): Promise<void>;
  qq(msg: WebviewToHost): Promise<void>;
  /** 与改造前 switch 的 default 分支逐字一致的版本错位告警。 */
  warnUnknown(msg: WebviewToHost): void;
}

export type WebviewRouteHandler = (
  ctx: WebviewRouteCtx,
  msg: WebviewToHost,
) => Promise<void> | void;

// 四个域各一个共享 handler，等价于原 switch 里「多个 case 标签共用一个 body」。
const toSession = (ctx: WebviewRouteCtx, msg: WebviewToHost): Promise<void> => ctx.session(msg);
const toApproval = (ctx: WebviewRouteCtx, msg: WebviewToHost): Promise<void> => ctx.approval(msg);
const toSuperAgent = (ctx: WebviewRouteCtx, msg: WebviewToHost): Promise<void> => ctx.superAgent(msg);
const toQq = (ctx: WebviewRouteCtx, msg: WebviewToHost): Promise<void> => ctx.qq(msg);
const toWarn = (ctx: WebviewRouteCtx, msg: WebviewToHost): void => ctx.warnUnknown(msg);

/**
 * 唯一路由来源。key 集合严格等于 WebviewToHost["type"]：
 *  - 漏一个 type → `satisfies Record<...>` 编译期报错；
 *  - 多一个 key → 对象字面量多余属性检查报错；
 *  - 类型被擦除后漏项 → 下方 `assertAllWebviewTypesRouted` 与单测兜底。
 *
 * `setCodeContext` 虽声明在 WebviewToHost，但实际只在 Host→Webview 方向使用
 * （panel.ts 的 postToWebview），wire 类型本次不改；它沿用原 default 的告警
 * 行为，保证从 webview 误发时行为与改造前逐字一致。
 */
export const WEBVIEW_ROUTES = {
  // --- 会话 / 宿主通用（含设置、MCP、资源、记忆、附件、模型与 Profile） ---
  ready: toSession,
  sendPrompt: toSession,
  queueAction: toSession,
  resolveContext: toSession,
  cancel: toSession,
  compressNow: toSession,
  newSession: toSession,
  setModel: toSession,
  setThink: toSession,
  openLocation: toSession,
  openExternal: toSession,
  runInTerminal: toSession,
  searchFiles: toSession,
  setSessionRoots: toSession,
  stageFiles: toSession,
  pickAttachments: toSession,
  pickDefaultWorkspace: toSession,
  openImage: toSession,
  saveAuth: toSession,
  clearAuth: toSession,
  activateProfile: toSession,
  deleteProfile: toSession,
  setOnboardingDismissed: toSession,
  loadSession: toSession,
  deleteSession: toSession,
  setSessionFlags: toSession,
  renameSession: toSession,
  refreshAuth: toSession,
  refreshModels: toSession,
  refreshSuperProfileModels: toSession,
  restartCli: toSession,
  openSettings: toSession,
  setHostSettings: toSession,
  setContextWindowOverrides: toSession,
  listMcpServers: toSession,
  saveMcpServers: toSession,
  mcpStatus: toSession,
  fetchModelMetadata: toSession,
  cancelModelMetadata: toSession,
  listAssets: toSession,
  readAsset: toSession,
  saveAsset: toSession,
  createAsset: toSession,
  deleteAsset: toSession,
  generateAsset: toSession,
  listMemory: toSession,
  readMemoryFile: toSession,
  saveMemoryFile: toSession,
  appendMemoryFact: toSession,
  deleteMemoryFacts: toSession,
  createProjectMemory: toSession,
  applyMemoryCandidates: toSession,
  dismissMemoryCandidates: toSession,
  curateMemoryNow: toSession,
  openMemoryFile: toSession,
  generateKnowledge: toSession,
  setKnowledgeInjection: toSession,
  openKnowledgeFile: toSession,
  regenerate: toSession,
  deleteUserMessage: toSession,
  editAndResend: toSession,
  exportSession: toSession,
  enhancePrompt: toSession,
  cancelEnhance: toSession,
  toastAction: toSession,
  exportToolOutput: toSession,

  // --- 审批 / 提问 / Plan / diff 回退确认 ---
  respondApproval: toApproval,
  answerQuestions: toApproval,
  respondProfileSwitch: toApproval,
  revertTool: toApproval,
  applyHunkSelection: toApproval,
  restoreCheckpoint: toApproval,
  requestTurnChanges: toApproval,
  revertTurnFile: toApproval,
  openDiff: toApproval,
  togglePlanItem: toApproval,

  // --- Super Agent 看板 / 动作 ---
  stopSubagent: toSuperAgent,
  superAgent: toSuperAgent,
  superRetryWave: toSuperAgent,
  superRetryFailed: toSuperAgent,
  requestSuperResidueList: toSuperAgent,
  superResidueHandle: toSuperAgent,
  respondSuperResidueConfirm: toSuperAgent,

  // --- QQ ---
  qqSettingsPatch: toQq,
  qqTaskAction: toQq,
  qqConfigAction: toQq,
  qqUserAction: toQq,
  qqManagedSetup: toQq,
  qqTakeover: toQq,

  // --- 仅 Host→Webview 方向使用；webview 误发时保持原 default 告警行为 ---
  setCodeContext: toWarn,
} satisfies Record<WebviewToHost["type"], WebviewRouteHandler>;

/** 运行时可枚举的路由键清单（类型擦除后仍可与显式数组对账）。 */
export const WEBVIEW_ROUTE_TYPES = Object.keys(WEBVIEW_ROUTES) as WebviewToHost["type"][];

/**
 * 编译期穷尽断言：WebviewToHost 新增 type 而本表漏项时，MissingRouteTypes
 * 不再是 never，常量类型随之变成 never，赋值 true 即触发编译错误。
 */
type MissingRouteTypes = Exclude<WebviewToHost["type"], (typeof WEBVIEW_ROUTE_TYPES)[number]>;
export const assertAllWebviewTypesRouted: MissingRouteTypes extends never ? true : never = true;
