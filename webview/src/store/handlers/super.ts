import {
  EVICT_KEEP_BLOCKS,
  evictBlockPayloads,
  sanitizeTranscriptBlocks,
} from "../../../../shared/messages";
import type { HostMessageHandler } from "./context";

/**
 * Super Agent domain: child transcripts, residue cleanup handshakes and the
 * super-profile model list. Stale requestId replies are "claimed" (return
 * `true`) even though they are rejected — the original dispatcher stopped on
 * them too, so they must never fall through to the unknown-message warn.
 */
export const handleSuperMessage: HostMessageHandler = (ctx, msg) => {
  if (msg.type === "superTranscript") {
    ctx.set((s) => {
      const prev = s.superTranscripts[msg.sessionId] ?? [];
      if (msg.from > 0 && msg.from > prev.length) {
        // A patch was missed (should not happen with ordered postMessage):
        // ask for the full transcript; the reply comes back with from = 0.
        ctx.get().send({ type: "superAgent", action: "transcript", sessionId: msg.sessionId });
        return s;
      }
      const merged =
        msg.from <= 0 ? msg.blocks : [...prev.slice(0, msg.from), ...msg.blocks];
      // 历史转录快照 / 旧版 wire 可能带缺字段的畸形块。入站时先规范化：
      // 合法块 identity 不变，畸形块被修补或丢弃，避免 BlockView 渲染期抛错。
      const safe = sanitizeTranscriptBlocks(merged);
      // Same payload budget as the main transcript: a long-running child can
      // accumulate large tool outputs, and the detail pane only mounts a
      // window of blocks at a time.
      const capped = evictBlockPayloads(safe, EVICT_KEEP_BLOCKS);
      return { superTranscripts: { ...s.superTranscripts, [msg.sessionId]: capped } };
    });
    return true;
  }
  if (msg.type === "superResidueConfirm") {
    // 宿主组装好的文案（含警示）原样存入，SuperResidueConfirmDialog 读取它
    // 弹出阻断式确认框；answer 后由 respondSuperResidueConfirm 清空。
    ctx.set({ superResidueConfirm: msg });
    return true;
  }
  if (msg.type === "superResidueList") {
    // 只认领最近一次请求的回包：requestId 不匹配说明是迟到的旧清单
    // （刷新期间到达），用它覆盖会把旧令牌塞回视图，下一次操作被宿主拒绝。
    if (ctx.get().superResidueRequestId !== msg.requestId) return true;
    ctx.set({ superResidueList: msg, superResidueLoading: false });
    return true;
  }
  if (msg.type === "superProfileModels") {
    // 回包配对：宿主原样回显请求序号，只认**最近一次**发出的 id —— 慢端点 /
    // 切换配置期间迟到的旧回包一律丢弃。
    if (typeof msg.requestId === "number") {
      if (msg.requestId !== ctx.get().superProfileModelsRequestId) return true;
    } else {
      // 宿主主动推送（面板外改了 iflow.superAgentProfile / superAgentModel，
      // 不是回包，没有 id 可配对）：退回 profileName 启发式作双保险。
      const selected = (ctx.get().hostSettings.superAgentProfile ?? "").trim();
      if (selected) {
        if (msg.profileName !== selected) return true;
      } else {
        const activeName = (ctx.get().state?.auth.profiles.find((p) => p.active)?.name ?? "").trim();
        if (activeName && msg.profileName && msg.profileName !== activeName) return true;
      }
    }
    ctx.set({ superProfileModelsView: msg });
    return true;
  }
  return false;
};
