import type { HostMessageHandler } from "./context";

/**
 * QQ remote-task domain. All of these ride independent channels (never the
 * snapshot / blockPatch projection), so each is a plain replacement.
 */
export const handleQqMessage: HostMessageHandler = (ctx, msg) => {
  if (msg.type === "qqSettings") {
    ctx.set({ qqSettings: msg.values });
    return true;
  }
  if (msg.type === "qqStatus") {
    ctx.set({ qqStatus: { connected: msg.connected, detail: msg.detail } });
    return true;
  }
  if (msg.type === "qqTakeoverState") {
    // 远程接续是 host 权威的纯内存态：按回推值同步按钮与冻结门，不写快照。
    ctx.set({ remoteTakeover: msg.active });
    return true;
  }
  if (msg.type === "qqPendingUsers") {
    // 授权模型：宿主每次全量重发（新增 / 放行 / 拒绝都会推），直接替换。
    ctx.set({ qqPendingUsers: msg.users });
    return true;
  }
  if (msg.type === "qqLoginQr") {
    // 一键托管的二维码回执走独立通道，快照不覆盖。dataUrl 的合法性由
    // QqSettings 在送进 <img> 前用 isQrDataUrl 自检（防御恶意 host 消息）。
    ctx.set({ qqLoginQr: msg });
    return true;
  }
  if (msg.type === "qqManagedStatus") {
    ctx.set({ qqManagedStatus: msg });
    return true;
  }
  return false;
};
