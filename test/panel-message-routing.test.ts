/**
 * Webview 消息路由等价性 + 穷尽性守卫。
 *
 * 阶段 8 把 handleWebviewMessage 的 89-case 顶层 switch 换成穷尽路由表
 * src/panel/panel-routes.ts。这是行为不变重构，硬指标是：
 *   ① 路由表 key 集合 == WebviewToHost 全部 type（类型层 satisfies + never
 *      断言 + 运行时显式数组对账，防止类型擦除后漏项）；
 *   ② 89 个重构前真实路由 + 新增 initIndexSkip - 移除 respondApproval = 89 个 == 逐字提取的 case 清单；
 *   ③ 4 个分域方法仍精确包含预期 case（处理逻辑未被搬运丢失）。
 *
 * 方向修正：`setCodeContext` 只走 Host→Webview（HostToWebview），已从
 * WebviewToHost 与路由表移除；本文件同时断言它不再属于 WebviewToHost。
 *
 * 任何新增/删除/改名的消息类型都必须显式更新这里——防止有人借重构偷偷
 * 增删路由或把某个 case 搬丢（静默 drop 是最危险的回归）。
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { WebviewToHost } from "../shared/messages.js";
import {
  WEBVIEW_ROUTES,
  WEBVIEW_ROUTE_TYPES,
  assertAllWebviewTypesRouted,
} from "../src/panel/panel-routes.js";

/** 重构前从原 switch 逐字提取的 83 个 case 类型（源码顺序），外加多仓库协作
 * 新增的 setSessionRoots = 84 个，再加设置页上下文窗口覆写
 * setContextWindowOverrides = 85 个，再加「立即整理记忆」curateMemoryNow = 86 个，
 * 再加默认工作区目录选择 pickDefaultWorkspace = 87 个，
 * 再加底部「压缩上下文」按钮 compressNow = 88 个，
 * 再加「超流体」设置页按 Profile 拉模型列表 refreshSuperProfileModels = 89 个，
 * 再加 /init 索引「暂时跳过」initIndexSkip = 90 个（移除 respondApproval 后 89 个）。 */
const EXPECTED_CASES = [
  "ready", "sendPrompt", "queueAction", "resolveContext", "stopSubagent", "superAgent",
  "superRetryWave", "superRetryFailed", "requestSuperResidueList", "superResidueHandle",
  "cancel", "compressNow", "newSession", "setModel", "setThink", "openLocation", "openExternal",
  "answerQuestions", "respondProfileSwitch", "respondSuperResidueConfirm",
  "revertTool", "applyHunkSelection", "restoreCheckpoint", "requestTurnChanges",
  "revertTurnFile", "openDiff", "runInTerminal", "searchFiles", "setSessionRoots", "stageFiles",
  "pickAttachments", "pickDefaultWorkspace", "openImage", "saveAuth", "clearAuth", "activateProfile", "deleteProfile",
  "setOnboardingDismissed", "loadSession", "deleteSession", "setSessionFlags", "renameSession",
  "refreshAuth", "refreshModels", "refreshSuperProfileModels", "restartCli", "openSettings", "setHostSettings",
  "setContextWindowOverrides",
  "listMcpServers", "saveMcpServers", "mcpStatus", "fetchModelMetadata", "cancelModelMetadata",
  "listAssets", "readAsset", "saveAsset", "createAsset", "deleteAsset", "generateAsset",
  "listMemory", "readMemoryFile", "saveMemoryFile", "appendMemoryFact", "deleteMemoryFacts",
  "createProjectMemory", "applyMemoryCandidates", "dismissMemoryCandidates", "curateMemoryNow",
  "openMemoryFile",
  "generateKnowledge", "setKnowledgeInjection", "openKnowledgeFile", "regenerate",
  "deleteUserMessage", "forkSession", "editAndResend", "exportSession", "enhancePrompt", "cancelEnhance",
  "toastAction", "togglePlanItem", "exportToolOutput", "initIndexSkip", "qqSettingsPatch", "qqTaskAction",
  "qqConfigAction", "qqUserAction", "qqManagedSetup", "qqTakeover",
] as const;

/**
 * WebviewToHost 全部 wire type 的显式运行时清单 = 89 个真实路由。
 * setCodeContext 只走 Host→Webview，不属于 WebviewToHost。
 */
const ALL_WEBVIEW_TYPES = [...EXPECTED_CASES] as const satisfies readonly WebviewToHost["type"][];

/** 编译期穷尽断言：联合里出现清单未覆盖的 type 时，常量类型变成 never，赋值失败。 */
type MissingFromList = Exclude<WebviewToHost["type"], (typeof ALL_WEBVIEW_TYPES)[number]>;
const assertListComplete: MissingFromList extends never ? true : never = true;

/** 方向修正断言：setCodeContext 不得重新流入 WebviewToHost。 */
type SetCodeContextLeak = Extract<WebviewToHost["type"], "setCodeContext">;
const assertSetCodeContextNotWebviewToHost: SetCodeContextLeak extends never ? true : never = true;

/** 4 域的精确划分（阶段 7 的设计结论，逐域固化；阶段 8 未改动分域方法）。 */
const DOMAIN_CASES = {
  handleSessionMessage: [
    "ready", "sendPrompt", "queueAction", "resolveContext", "cancel", "compressNow", "newSession", "setModel",
    "setThink", "openLocation", "openExternal", "runInTerminal", "searchFiles", "setSessionRoots", "stageFiles",
    "pickAttachments", "pickDefaultWorkspace", "openImage", "saveAuth", "clearAuth", "activateProfile", "deleteProfile",
    "setOnboardingDismissed", "loadSession", "deleteSession", "setSessionFlags", "renameSession",
    "refreshAuth", "refreshModels", "refreshSuperProfileModels", "restartCli", "openSettings", "setHostSettings",
    "setContextWindowOverrides",
    "listMcpServers", "saveMcpServers", "mcpStatus", "fetchModelMetadata", "cancelModelMetadata",
    "listAssets", "readAsset", "saveAsset", "createAsset", "deleteAsset", "generateAsset",
    "listMemory", "readMemoryFile", "saveMemoryFile", "appendMemoryFact", "deleteMemoryFacts",
    "createProjectMemory", "applyMemoryCandidates", "dismissMemoryCandidates", "curateMemoryNow",
    "openMemoryFile",
    "generateKnowledge", "setKnowledgeInjection", "openKnowledgeFile", "regenerate",
    "deleteUserMessage", "forkSession", "editAndResend", "exportSession", "enhancePrompt", "cancelEnhance",
    "toastAction", "exportToolOutput", "initIndexSkip",
  ],
  handleApprovalMessage: [
    "answerQuestions", "respondProfileSwitch", "revertTool",
    "applyHunkSelection", "restoreCheckpoint", "requestTurnChanges", "revertTurnFile", "openDiff",
    "togglePlanItem",
  ],
  handleSuperMessage: ["stopSubagent", "superAgent", "superRetryWave", "superRetryFailed", "requestSuperResidueList", "superResidueHandle", "respondSuperResidueConfirm"],
  handleQqMessage: [
    "qqSettingsPatch", "qqTaskAction", "qqConfigAction", "qqUserAction", "qqManagedSetup",
    "qqTakeover",
  ],
} as const;

const here = path.dirname(fileURLToPath(import.meta.url));
const panelSource = fs.readFileSync(path.join(here, "..", "src", "panel", "panel.ts"), "utf8");

/** 换行 + 两空格缩进的 private 方法标记（避免源码里出现转义字符）。 */
const NEXT_PRIVATE = String.fromCharCode(10) + "  private ";

/** 取某个 private 方法从签名到下一个 private 方法之间的源码。 */
function methodBody(signature: string): string {
  const start = panelSource.indexOf(signature);
  if (start < 0) throw new Error(`panel.ts 找不到方法：${signature}`);
  const bodyStart = start + signature.length;
  const next = panelSource.indexOf(NEXT_PRIVATE, bodyStart);
  return panelSource.slice(start, next < 0 ? panelSource.length : next);
}

function caseLabels(source: string): string[] {
  return [...source.matchAll(/^      case "([^"]+)":/gm)].map((m) => m[1]!);
}

const sorted = (xs: readonly string[]) => [...xs].sort();

describe("阶段 8 · Webview 消息路由表穷尽性", () => {
  it("类型层穷尽断言成立（路由表 + 显式清单都覆盖 WebviewToHost 全部 type）", () => {
    expect(assertAllWebviewTypesRouted).toBe(true);
    expect(assertListComplete).toBe(true);
    expect(assertSetCodeContextNotWebviewToHost).toBe(true);
  });

  it("路由表 key 集合 == 显式清单（89 个真实路由）", () => {
    expect(Object.keys(WEBVIEW_ROUTES)).toHaveLength(ALL_WEBVIEW_TYPES.length);
    expect(sorted(WEBVIEW_ROUTE_TYPES)).toEqual(sorted(ALL_WEBVIEW_TYPES));
    expect(new Set(WEBVIEW_ROUTE_TYPES).size).toBe(ALL_WEBVIEW_TYPES.length);
  });

  it("90 个真实路由与逐字提取的 case 清单相等，且不含 setCodeContext", () => {
    expect(WEBVIEW_ROUTE_TYPES).toHaveLength(90);
    expect(sorted(WEBVIEW_ROUTE_TYPES)).toEqual(sorted(EXPECTED_CASES));
    // 方向修正：该 wire type 只走 Host→Webview，不再占用 WebviewToHost 路由。
    expect(WEBVIEW_ROUTE_TYPES).not.toContain("setCodeContext");
  });
});

describe("阶段 7 · Webview 消息路由分域等价性（分域方法未改动）", () => {
  it("4 个分域函数的 case 之和 == 固化清单（没有 case 在搬运中丢失或被吞掉）", () => {
    const all: string[] = [];
    for (const method of Object.keys(DOMAIN_CASES)) {
      const sig = `private async ${method}(msg: WebviewToHost): Promise<void> {`;
      all.push(...caseLabels(methodBody(sig)));
    }
    expect(sorted(all)).toEqual(sorted(EXPECTED_CASES));
  });

  it("每个域精确包含预期 case（跨域归属变化必须显式讨论）", () => {
    for (const [method, expected] of Object.entries(DOMAIN_CASES)) {
      const sig = `private async ${method}(msg: WebviewToHost): Promise<void> {`;
      expect(sorted(caseLabels(methodBody(sig)))).toEqual(sorted(expected));
    }
  });

  it("case 无重复：每个 wire 类型在每个域只出现一次", () => {
    for (const method of Object.keys(DOMAIN_CASES)) {
      const sig = `private async ${method}(msg: WebviewToHost): Promise<void> {`;
      const labels = caseLabels(methodBody(sig));
      expect(new Set(labels).size).toBe(labels.length);
    }
  });
});
