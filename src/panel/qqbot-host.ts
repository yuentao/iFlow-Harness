/**
 * QQBot 官方路线的宿主侧编排辅助（M3-C，纯逻辑 / 可注入 / 可单测）。
 *
 * 职责边界：
 *  - 把「构造 QQBot 官方通道」做成纯工厂：构造官方 QqBotAdapter 并用
 *    `setEventCallback` 把入站消息接进 QqService.handleInboundMessage
 *    （M2 的事件出口就是这道接缝）。已收敛到 QQBot 单一路径，无其它通道分流。
 *  - 把「扫码绑定」的零件（协议 / 会话 / 回调 → webview 消息 / 凭据落盘）
 *    做成纯函数，panel 只负责调用与生命周期。
 *  - 本模块不 import vscode、不碰 panel 私有状态、不 spawn 进程。
 *
 * 安全纪律：
 *  - appId / appSecret / userOpenid 只写 SecretStorage：appSecret 用已有的
 *    `QQ_SECRET_KEYS.appSecret`，appId 用本模块的 `QQBOT_APP_ID_SECRET_KEY`
 *    （不复用 endpoint —— 那是 HTTP 地址字段，塞应用 id 会让配置语义
 *    混乱且被 validateQqConfig 当成 URL 校验）；userOpenid 用本模块的
 *    `QQBOT_USER_OPENID_SECRET_KEY`，绝不落普通配置、绝不进日志。
 *  - 失败文案过 `redactSecrets` 再推 webview；本模块没有任何 console/log 调用。
 *  - 二维码 data URL 复用 shared 的 `isQrDataUrl` 护栏（严格 PNG + base64）。
 */

import { l10n } from "vscode";
import { encodeQrPng } from "../qq/qqbot/qr-png.js";
import { isQrDataUrl, type HostToWebview } from "../../shared/messages.js";
import type { InboundMessage, OutboundMessage, SendResult } from "../qq/adapter/types.js";
import { QQ_SECRET_KEYS } from "../qq/config.js";
import { QqBotAdapter, type QqBotEventHandler } from "../qq/qqbot/adapter.js";
import {
  QqBotBindSession,
  type QqBotCredentials,
  type QqBotQrProtocolLike as BindProtocolLike,
  type QrProgressPhase,
} from "../qq/qqbot/bind.js";
import { QqBotQrProtocol, createNodeCrypto, createNodeHttp, redactSecrets } from "../qq/qqbot/protocol-client.js";
import type { QqBotCrypto, QqBotHttp } from "../qq/qqbot/protocol-client.js";
import { createNodeQqBotTransport } from "../qq/qqbot/ws-transport.js";
import type { QqServiceDeliverInput, QqDeliveryOutcome } from "../qq/service.js";
import type { QqTranslate } from "../qq/translate.js";

/** 宿主侧 QQ 本地可见文案翻译器（本模块可 import vscode）。 */
const qqTranslate: QqTranslate = (message, ...args) =>
  l10n.t(message, ...(args as Array<string | number | boolean>));

// ---------------------------------------------------------------------------
// webview 消息形状与阶段映射（QQBot 单一路径下由本模块自持）
// ---------------------------------------------------------------------------

/** HostToWebview 的托管进度消息形状（从协议取，避免两侧漂移）。 */
export type ManagedStatusMessage = Extract<HostToWebview, { type: "qqManagedStatus" }>;
/** HostToWebview 的扫码消息形状。 */
export type QrLoginMessage = Extract<HostToWebview, { type: "qqLoginQr" }>;

/** 去掉文本里所有 token 出现（manager 已脱敏，这里再兜一层）。 */
function redactManagedToken(text: string, token: string | undefined): string {
  if (!token) return text;
  return text.split(token).join("[REDACTED]");
}

/**
 * manager 阶段快照 → qqManagedStatus 消息。
 * phase 直接透传；message 过 token 脱敏；progress 仅在数值时携带。
 */
export function toManagedStatusMessage(
  status: { phase: ManagedStatusMessage["phase"]; message: string; progress?: number },
  token?: string,
): ManagedStatusMessage {
  const out: ManagedStatusMessage = {
    type: "qqManagedStatus",
    phase: status.phase,
    message: redactManagedToken(status.message, token),
  };
  if (typeof status.progress === "number") out.progress = status.progress;
  return out;
}

/** 取消扫码 / 登录结束后的清屏帧（dataUrl 空、phase=expired）。 */
export function buildClearedQrMessage(now: number): QrLoginMessage {
  return { type: "qqLoginQr", dataUrl: "", expiresAt: now, phase: "expired" };
}

/**
 * 扫码绑定成功后的清屏帧（dataUrl 空、expiresAt 0、phase=confirmed）。
 *
 * 成功路径必须主动推这一帧：webview 的 `qqLoginQr` 是独立于快照的通道，
 * 宿主若不覆盖，上一帧 `waiting_scan` 的二维码会连同倒计时一直挂着 ——
 * 用户实测「底部已显示已连接 QQBot 官方网关，中间仍是大二维码 + 剩余 40s」。
 * `dataUrl` 空串过不了 `isQrDataUrl`，因此即使 webview 侧还没收到连接状态，
 * 也不会把旧码送进 `<img>`。
 */
export function buildConfirmedQrMessage(): QrLoginMessage {
  return { type: "qqLoginQr", dataUrl: "", expiresAt: 0, phase: "confirmed" };
}

// ---------------------------------------------------------------------------
// 凭据存储
// ---------------------------------------------------------------------------

/**
 * appId 在 SecretStorage 里的键名。
 *
 * `QQ_SECRET_KEYS` 没有 appId 键，而 endpoint 是 HTTP 基地址（会被
 * validateQqConfig 当 URL 校验），两者都不适合塞应用 id —— 因此在本模块
 * 单独声明一个点分段键，与现有键风格一致。
 */
export const QQBOT_APP_ID_SECRET_KEY = "iflow.qq.app-id";

/**
 * 扫码者 openid 在 SecretStorage 里的键名。
 *
 * 这是「绑定者身份已知」的唯一可信来源：`QqService` 用它判定 `/qq unbind`
 * 与审批特权的绑定者分支。绝不写进普通 settings/store，也不进日志
 * （确需展示时最多打前 4 位 + 省略号）；服务层读不到它时身份未知，
 * 特权操作一律拒绝，绝不退回白名单首项（那会重新引入提权）。
 */
export const QQBOT_USER_OPENID_SECRET_KEY = "iflow.qq.user-openid";

/** 凭据读写只需 SecretStorage 的最小面（panel 的 QqSettingsIo 天然满足）。 */
export interface QqBotCredentialIo {
  getSecret(key: string): Promise<string | undefined>;
  setSecret(key: string, value: string): Promise<void>;
  deleteSecret(key: string): Promise<void>;
}

export interface QqBotStoredCredentials {
  appId: string;
  appSecret: string;
  userOpenid?: string;
}

/** 扫码成功 → 凭据落盘。凭据不完整时抛错，绝不写半截。 */
export async function storeQqBotCredentials(
  io: QqBotCredentialIo,
  creds: QqBotCredentials,
): Promise<void> {
  const appId = typeof creds.appId === "string" ? creds.appId.trim() : "";
  const appSecret = typeof creds.appSecret === "string" ? creds.appSecret.trim() : "";
  if (!appId || !appSecret) throw new Error("扫码返回的凭据不完整");
  await io.setSecret(QQBOT_APP_ID_SECRET_KEY, appId);
  await io.setSecret(QQ_SECRET_KEYS.appSecret, appSecret);
  const userOpenid = typeof creds.userOpenid === "string" ? creds.userOpenid.trim() : "";
  if (userOpenid) {
    await io.setSecret(QQBOT_USER_OPENID_SECRET_KEY, userOpenid);
  } else {
    // 重绑但这次没拿到 openid 时清掉旧值：残留身份会让上一次的扫码者
    // 继续通过解绑 / 审批门禁。身份未知才是安全缺省。
    await io.deleteSecret(QQBOT_USER_OPENID_SECRET_KEY);
  }
}

/** 常规启动时读取已绑定凭据；任一主凭据缺失返回 null（提示用户先扫码绑定）。 */
export async function readQqBotCredentials(
  io: QqBotCredentialIo,
): Promise<QqBotStoredCredentials | null> {
  const [appId, appSecret, userOpenid] = await Promise.all([
    io.getSecret(QQBOT_APP_ID_SECRET_KEY),
    io.getSecret(QQ_SECRET_KEYS.appSecret),
    io.getSecret(QQBOT_USER_OPENID_SECRET_KEY),
  ]);
  if (typeof appId !== "string" || appId.trim().length === 0) return null;
  if (typeof appSecret !== "string" || appSecret.trim().length === 0) return null;
  return {
    appId: appId.trim(),
    appSecret: appSecret.trim(),
    ...(typeof userOpenid === "string" && userOpenid.trim()
      ? { userOpenid: userOpenid.trim() }
      : {}),
  };
}

// ---------------------------------------------------------------------------
// adapter 分流 / 出站
// ---------------------------------------------------------------------------

/**
 * 分流结果：单一路径恒走 QQBot 官方 adapter。
 *
 * 保留 `kind` 判别字段是为了兼容既有调用点（panel 侧曾按 kind 分支），
 * 收敛到 QQBot 单一路径后它恒为 `"qqbot"`。
 */
export type QqChannelDispatch = { kind: "qqbot"; adapter: QqBotAdapter };

/** QqBotAdapter 鸭子类型（便于测试注入假实现）。 */
export type QqBotAdapterLike = QqBotAdapter;

/** adapter 构造入参（与 QqBotAdapterDeps 同形，另外把 log 暴露给宿主）。 */
export interface QqBotAdapterFactoryDeps {
  appId: string;
  appSecret: string;
  transport: ReturnType<typeof createNodeQqBotTransport>;
  gatewayUrl?: string;
  log?: (line: string) => void;
  translate?: QqTranslate;
}

export interface QqChannelDispatchDeps {
  appId: string;
  appSecret: string;
  /** 入站消息出口：panel 接到 service.handleInboundMessage。 */
  onInbound: (msg: InboundMessage) => void | Promise<void>;
  transport?: ReturnType<typeof createNodeQqBotTransport>;
  adapterFactory?: (deps: QqBotAdapterFactoryDeps) => QqBotAdapterLike;
  gatewayUrl?: string;
  log?: (line: string) => void;
  translate?: QqTranslate;
}

/**
 * 构造 QQBot 官方 adapter 通道（QQBot 单一路径）。
 *
 * 保留 `config` 入参仅为兼容既有调用点签名，不再按 config.adapter 分流；
 * 阶段4 起配置层已无 adapter 字段，故入参放宽为 unknown。
 * 构造出 adapter 后立刻用 `setEventCallback` 接上入站出口 —— 这是 M2 唯一
 * 的事件接缝，不能改用轮询或旁路调用。
 */
export function createQqChannelDispatch(
  _config: unknown,
  deps: QqChannelDispatchDeps,
): QqChannelDispatch {
  const transport = deps.transport ?? createNodeQqBotTransport();
  const args: QqBotAdapterFactoryDeps = {
    appId: deps.appId,
    appSecret: deps.appSecret,
    transport,
    translate: deps.translate ?? qqTranslate,
    ...(deps.gatewayUrl ? { gatewayUrl: deps.gatewayUrl } : {}),
    ...(deps.log ? { log: deps.log } : {}),
  };
  const adapter = deps.adapterFactory
    ? deps.adapterFactory(args)
    : new QqBotAdapter(args);
  const handler: QqBotEventHandler = (inbound) => deps.onInbound(inbound);
  adapter.setEventCallback(handler);
  return { kind: "qqbot", adapter };
}

/** 官方 adapter 出站：把 service 的投递契约翻译成 OutboundMessage。 */
export async function deliverViaQqBotAdapter(
  adapter: Pick<QqBotAdapter, "send">,
  msg: QqServiceDeliverInput,
): Promise<QqDeliveryOutcome> {
  const out: OutboundMessage = {
    chatType: msg.chatType,
    chatId: msg.chatId,
    text: msg.text,
    ...(msg.replyToMsgId ? { replyToMsgId: msg.replyToMsgId } : {}),
    ...(msg.dedupeKey ? { dedupeKey: msg.dedupeKey } : {}),
  };
  const result: SendResult = await adapter.send(out);
  if (result.ok) return { ok: true };
  // retryable 原样透传：4xx 类确定性拒绝不该被服务的重试循环再烧一遍窗口。
  //
  // error 也必须原样透传（**绝不在这里丢掉**）：它是平台给出的真实拒绝原因
  // （含业务错误码，例如「QQBot: 业务错误 40054（主动消息额度已用尽）」）。
  // 丢掉它，上层就只剩一句「未能送达」—— 面板与 `health().detail` 看不到原因、
  // 任务记录里没有错误码、归档事件里也没有留痕，「静默丢弃」就无法追查。
  const error = typeof result.error === "string" ? result.error.trim() : "";
  return {
    ok: false,
    retryable: result.retryable,
    ...(error ? { error } : {}),
  };
}

// ---------------------------------------------------------------------------
// 扫码绑定会话
// ---------------------------------------------------------------------------

/** 扫码零件的注入面；缺省用 node:https / node:crypto + 内联 PNG 渲染。 */
export interface QqBotBindRuntimeDeps {
  http?: QqBotHttp;
  crypto?: QqBotCrypto;
  renderQr?: (url: string) => Promise<string>;
  now?: () => number;
  source?: string;
  log?: (line: string) => void;
  /** 测试注入假协议（避免真网络），签名与 QqBotQrProtocol.start 一致。 */
  protocolFactory?: (opts: {
    http: QqBotHttp;
    crypto: QqBotCrypto;
    renderQr: (url: string) => Promise<string>;
    source?: string;
    log?: (line: string) => void;
  }) => BindProtocolLike;
}

export interface QqBotBindRuntime {
  protocol: BindProtocolLike;
  session: QqBotBindSession;
}

/** 构造 QqBotQrProtocol + QqBotBindSession（M3-A 协议优先，SDK 分支留空）。 */
export function createQqBotBindRuntime(deps: QqBotBindRuntimeDeps = {}): QqBotBindRuntime {
  const http = deps.http ?? createNodeHttp();
  const crypto = deps.crypto ?? createNodeCrypto();
  const renderQr = deps.renderQr ?? renderQrPng;
  const protocol = deps.protocolFactory
    ? deps.protocolFactory({
        http,
        crypto,
        renderQr,
        ...(deps.source ? { source: deps.source } : {}),
        ...(deps.log ? { log: deps.log } : {}),
      })
    : new QqBotQrProtocol({
        http,
        crypto,
        renderQr,
        ...(deps.source ? { source: deps.source } : {}),
        ...(deps.now ? { now: deps.now } : {}),
        ...(deps.log ? { log: deps.log } : {}),
      });
  // BindSession 的 SDK 分支在这里用不到（protocol 已注入），但构造签名要求
  // 两个函数：给会抛错的占位实现，万一将来有人误删 protocol 分支会显式失败，
  // 绝不静默退化成「假二维码」。
  const session = new QqBotBindSession({
    protocol,
    startQrConnect: () => {
      throw new Error("QQBot: 未注入 SDK 启动器（应走自实现扫码协议）");
    },
    renderQr,
    ...(deps.now ? { now: deps.now } : {}),
    ...(deps.log ? { log: deps.log } : {}),
  });
  return { protocol, session };
}

/** onQr → qqLoginQr（dataUrl 已由协议层过 isQrDataUrl 护栏）。 */
export function qrReadyMessage(dataUrl: string, expiresAt: number): QrLoginMessage {
  return { type: "qqLoginQr", dataUrl, expiresAt, phase: "waiting_scan" };
}

/** 协议阶段 → qqManagedStatus（枚举取协议允许值，绝不发明新 phase）。 */
export function qrProgressMessage(phase: QrProgressPhase): ManagedStatusMessage {
  switch (phase) {
    case "waiting_scan":
      return {
        type: "qqManagedStatus",
        phase: "waiting_login",
        message: l10n.t("请用 QQ 扫码绑定机器人"),
      };
    case "scanned":
      return {
        type: "qqManagedStatus",
        phase: "waiting_login",
        message: l10n.t("已扫码，请在手机上确认"),
      };
    case "confirmed":
      return {
        type: "qqManagedStatus",
        phase: "logged_in",
        message: l10n.t("已确认，正在建立连接"),
      };
  }
}

/** 失败文案 → qqManagedStatus error（再过一次脱敏 + 长度上限）。 */
export function qrFailureMessage(message: string): ManagedStatusMessage {
  const safe = redactSecrets(typeof message === "string" ? message : l10n.t("扫码失败"));
  return {
    type: "qqManagedStatus",
    phase: "error",
    message: safe.length > 500 ? `${safe.slice(0, 500)}…` : safe,
  };
}

/** 推给 webview 的扫码帧统一过护栏（非法 dataUrl 退化成清屏帧）。 */
export function sanitizeQrLoginMessage(msg: QrLoginMessage): QrLoginMessage {
  if (isQrDataUrl(msg.dataUrl)) return msg;
  return { ...msg, dataUrl: "", phase: "expired" };
}

/**
 * `renderQr` 的宿主侧适配：委托给纯函数 `encodeQrPng`，保留 Promise 形态。
 *
 * 编码器本体（QR 矩阵 + PNG 分块/CRC + Base64）已抽到
 * `src/qq/qqbot/qr-png.ts`，这里只做 async 包装，输出逐字节不变。
 */
export async function renderQrPng(url: string): Promise<string> {
  return encodeQrPng(url);
}
