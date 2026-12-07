import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import {
  Brain,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsDownUp,
  ListOrdered,
  Loader2,
  Paperclip,
  Radio,
  SendHorizontal,
  Square,
  Unplug,
  Wand2,
} from "lucide-react";
import type { ModelInfoUi, ThinkLevel, WebviewToHost } from "../../../shared/messages";
import { t } from "../i18n";
import { Button, ConfirmDialog, Dropdown, HelpTip, ICON_INLINE, SearchInput, Segmented, fuzzyScore } from "./ui";
import { SessionUsageChip } from "./ComposerUsageChip";

/** UI-audit 4.6: the model menu only grows a search row past this many models
 * — a five-entry catalog does not need a filter box above it. */
const MODEL_SEARCH_MIN = 8;

/** Reasoning levels (label + one-line description), rendered as a section at
 * the bottom of the model menu. */
const THINK_LEVELS = [
  ["auto", "自动", "模型自行决定思考投入"],
  ["fast", "快速", "优先响应速度"],
  ["balanced", "平衡", "平衡速度与分析能力"],
  ["deep", "深度", "适合复杂任务、规划和调试"],
] as const satisfies ReadonlyArray<readonly [ThinkLevel, string, string]>;

export interface ComposerToolbarProps {
  models: ModelInfoUi[];
  currentModelId: string | null;
  thinkLevel: ThinkLevel;
  thinkUnsupported: boolean;
  modelLocked: boolean;
  modelSwitching: boolean;
  currentModelName: string;
  beginPending: (kind: "model" | "think", target: string) => void;
  send: (msg: WebviewToHost) => void;
  efficiencyMode: "steady" | "strict" | "turbo";
  updateHostSetting: (patch: { efficiencyMode: "steady" | "strict" | "turbo" }) => void;
  qqEnabled: boolean;
  remoteTakeover: boolean;
  takeoverConfirmOpen: boolean;
  setTakeoverConfirmOpen: Dispatch<SetStateAction<boolean>>;
  enhancing: boolean;
  /** `text.trim() !== ""`, read during the parent's render. */
  textAvailable: boolean;
  /** `enhanceOriginal.current !== null`, read during the parent's render. */
  enhanceAvailable: boolean;
  controlsLocked: boolean;
  sendBlocked: boolean;
  canStop: boolean;
  stopPending: boolean;
  compressPending: boolean;
  compressBlocked: boolean;
  enqueueMode: boolean;
  hasPayload: boolean;
  onEnhance: () => void;
  onPickAttachments: () => void;
  onCompress: () => void;
  onStop: () => void;
  onSubmit: () => void;
}

/**
 * The composer's fixed action row: model + usage entry, prompt-efficiency
 * tier, remote-takeover switch, enhance/attach/compress and the stop/send
 * shared slot. The model menu's local UI state (query, highlight, open state,
 * think sub-panel) and its focus/ref effects are private to this component —
 * none of it is read by the Composer shell.
 */
export function ComposerToolbar({
  models,
  currentModelId,
  thinkLevel,
  thinkUnsupported,
  modelLocked,
  modelSwitching,
  currentModelName,
  beginPending,
  send,
  efficiencyMode,
  updateHostSetting,
  qqEnabled,
  remoteTakeover,
  takeoverConfirmOpen,
  setTakeoverConfirmOpen,
  enhancing,
  textAvailable,
  enhanceAvailable,
  controlsLocked,
  sendBlocked,
  canStop,
  stopPending,
  compressPending,
  compressBlocked,
  enqueueMode,
  hasPayload,
  onEnhance,
  onPickAttachments,
  onCompress,
  onStop,
  onSubmit,
}: ComposerToolbarProps) {
  // Model dropdown fuzzy search: filters by name AND id (ids are what the
  // gateway actually accepts and often carry the meaningful segments).
  const [modelQuery, setModelQuery] = useState("");
  const [modelIndex, setModelIndex] = useState(0);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const currentModelRef = useRef<HTMLButtonElement | null>(null);
  /** UI-audit 4.6 (revised): reasoning level sits in a sticky footer of the
   * model menu (the row is always reachable, unlike a section appended after a
   * gateway's hundred-model list). Clicking it swaps the footer for the four
   * levels instead of stacking another section. Reset whenever the menu
   * closes, and focus moves into the panel when it opens (Dropdown only
   * focuses at open time). */
  const [thinkPanel, setThinkPanel] = useState(false);
  const thinkPanelRef = useRef<HTMLDivElement | null>(null);
  const thinkRowRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (thinkPanel) thinkPanelRef.current?.querySelector<HTMLElement>("button")?.focus();
  }, [thinkPanel]);
  const filteredModels = useMemo(() => {
    const q = modelQuery.trim();
    if (!q) return models.map((m) => ({ m, score: 0 }));
    return models
      .map((m) => ({
        m,
        score: Math.max(fuzzyScore(q, m.name) ?? -1, fuzzyScore(q, m.id) ?? -1),
      }))
      .filter((x) => x.score >= 0)
      .sort((a, b) => b.score - a.score);
  }, [modelQuery, models]);
  useEffect(() => {
    setModelIndex(0);
  }, [modelQuery]);

  // Scroll the active model into view when the dropdown opens (empty query
  // only, so manual scrolling / search results are never hijacked); the
  // `models` dep re-anchors after the async refreshModels reply re-renders
  // the list.
  useEffect(() => {
    if (modelMenuOpen && !modelQuery.trim()) {
      currentModelRef.current?.scrollIntoView({ block: "nearest" });
    }
  }, [modelMenuOpen, modelQuery, models]);

  return (
    <>
      {/* P1-7: fixed single row, two zones — left = session settings +
          status (shrinks via truncate / icon-only degradation), right =
          actions at a constant anchor. No flex-wrap: wrapping used to drop
          buttons to a second line and drift the send key's position. */}
      <div
        className={`flex shrink-0 items-center gap-1.5 transition-all duration-200 ${
          remoteTakeover ? "justify-center px-2 py-1.5" : "px-2 pb-2 pt-2"
        }`}
      >
        {/* The zone clips horizontally (the takeover collapse wipes the row
            away) but must NOT clip vertically: the canvas buttons carry
            `card-lift` (translateY(-1px) on hover) plus a card shadow, and
            `overflow: hidden` sliced the button's top border off exactly at
            the clip edge — the reported 「底部栏 hover 时上边缘被裁切掉一点」
            (measured in Chromium: hovered top 850 vs clip edge 851). */}
        <div
          className={`flex min-w-0 items-center gap-1.5 overflow-x-clip overflow-y-visible transition-all duration-200 ${
            remoteTakeover ? "max-w-0 flex-none opacity-0" : "max-w-full flex-1 opacity-100"
          }`}
        >
          {/* model dropdown — refreshed at open time: the host re-queries
              GET {baseUrl}/models, so newly added gateway models show up
              without restarting the session.
              UI-audit 4.6: ONE chip carries model + usage (occupancy bar and
              cost ride the trigger; the full breakdown lives in the status-bar
              tooltip, NOT in this menu), and the reasoning level is a sticky
              footer row here instead of its own control. The trigger shows the
              display NAME — it used to show the raw id while the menu listed
              names, so the two disagreed. */}
          {models.length > 0 && (
            <Dropdown
              direction="up"
              menuClass="w-60 max-w-[calc(100vw-24px)] max-h-[min(60vh,22rem)] overflow-y-auto"
              disabled={modelLocked}
              onOpenChange={(o) => {
                setModelMenuOpen(o);
                setThinkPanel(false);
                if (o) {
                  send({ type: "refreshModels" });
                  // keyboard highlight starts on the active model, not the top
                  const idx = currentModelId ? models.findIndex((m) => m.id === currentModelId) : -1;
                  setModelIndex(idx >= 0 ? idx : 0);
                } else {
                  setModelQuery("");
                }
              }}
              trigger={(open) => (
                <Button
                  variant="canvas"
                  className={`min-w-0${open ? " bg-surface-2" : ""}`}
                  aria-haspopup="menu"
                  aria-expanded={open}
                  aria-busy={modelSwitching || undefined}
                  title={modelSwitching ? t("切换中…") : t("模型")}
                  disabled={modelLocked}
                >
                  <span className="max-w-[130px] truncate @max-[520px]:max-w-[84px] @max-[340px]:max-w-[60px]">
                    {currentModelName}
                  </span>
                  <SessionUsageChip />
                  {modelSwitching ? (
                    <Loader2 className={`${ICON_INLINE} shrink-0 animate-spin text-primary`} />
                  ) : (
                    <ChevronDown className={`${ICON_INLINE} shrink-0 opacity-60`} />
                  )}
                </Button>
              )}
            >
              {(close) => (
                <>
                  {/* fuzzy search box: matches name and id; sticky so it stays
                      visible while the list scrolls. UI-audit 4.6: only worth a
                      row once the catalog is long enough to need filtering. */}
                  {models.length > MODEL_SEARCH_MIN && (
                  <div className="sticky top-0 z-10 border-b border-border/60 bg-panel/50 p-1.5 backdrop-blur-md">
                    <SearchInput
                      autoFocus
                      mono
                      value={modelQuery}
                      onChange={setModelQuery}
                      placeholder={t("搜索模型…")}
                      ariaLabel={t("搜索模型…")}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowDown") {
                          e.preventDefault();
                          setModelIndex((i) => Math.min(filteredModels.length - 1, i + 1));
                        } else if (e.key === "ArrowUp") {
                          e.preventDefault();
                          setModelIndex((i) => Math.max(0, i - 1));
                        } else if (e.key === "Enter") {
                          const hit = filteredModels[modelIndex];
                          if (!hit) return;
                          e.preventDefault();
                          if (hit.m.id !== currentModelId) {
                            beginPending("model", hit.m.id);
                            send({ type: "setModel", modelId: hit.m.id });
                          }
                          close();
                        }
                      }}
                    />
                  </div>
                  )}
                  {filteredModels.length === 0 && (
                    <div className="px-3 py-2 text-ui-label text-muted-foreground">{t("无匹配模型")}</div>
                  )}
                  {filteredModels.map(({ m }, i) => (
                    <button
                      key={m.id}
                      role="menuitem"
                      ref={m.id === currentModelId ? currentModelRef : undefined}
                      onClick={() => {
                        if (m.id !== currentModelId) {
                          beginPending("model", m.id);
                          send({ type: "setModel", modelId: m.id });
                        }
                        close();
                      }}
                      className={`flex w-full items-center gap-2 px-3 py-1.5 text-left ${
                        i === modelIndex ? "bg-accent/70" : "hover:bg-accent/50"
                      }`}
                    >
                      {/* UI-audit 4.6: primary line = friendly name, secondary =
                          the raw id. Gateways reuse display names, so the id is
                          what actually disambiguates two entries. */}
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-ui-label text-foreground" title={m.name}>
                          {m.name}
                        </span>
                        <span className="truncate font-mono text-ui-micro text-muted-foreground/80" title={m.id}>
                          {m.id}
                        </span>
                      </span>
                      {m.id === currentModelId && (
                        <Check className="ml-auto size-3 shrink-0 text-primary" />
                      )}
                    </button>
                  ))}

                  {/* UI-audit 4.6 (revised 2026-10-20): the reasoning level is a
                      STICKY footer row, never a section appended after the
                      list — some gateways expose dozens of models, so anything
                      at the end of a long scrolling list is unreachable.
                      Clicking the row swaps the footer for the four levels. */}
                  <div className="sticky bottom-0 z-10 border-t border-border/60 bg-panel/60 backdrop-blur-md">
                    {thinkPanel ? (
                      <div
                        ref={thinkPanelRef}
                        className="py-1"
                        onKeyDown={(e) => {
                          if (e.key !== "Escape") return;
                          // Esc backs out one level (panel → row) instead of
                          // dismissing the whole model menu; stopPropagation
                          // keeps Dropdown's document-level Escape closer out.
                          e.preventDefault();
                          e.stopPropagation();
                          setThinkPanel(false);
                          requestAnimationFrame(() => thinkRowRef.current?.focus());
                        }}
                      >
                        <button
                          role="menuitem"
                          className="flex w-full items-center gap-1 px-3 py-1 text-left text-ui-caption text-muted-foreground hover:bg-accent/50"
                          onClick={() => {
                            setThinkPanel(false);
                            // the clicked node disappears: hand focus back to
                            // the row that replaces it.
                            requestAnimationFrame(() => thinkRowRef.current?.focus());
                          }}
                        >
                          <ChevronLeft className="size-3.5 shrink-0" />
                          <span>{t("思考级别")}</span>
                        </button>
                        {THINK_LEVELS.map(([level, label, desc]) => {
                          const blocked = thinkUnsupported && level !== "auto";
                          return (
                            <button
                              key={level}
                              role="menuitem"
                              onClick={() => {
                                if (level !== thinkLevel && !blocked) {
                                  beginPending("think", level);
                                  send({ type: "setThink", level });
                                }
                                close();
                              }}
                              title={blocked ? t("当前模型不支持思考模式") : undefined}
                              className={`flex w-full flex-col items-start px-3 py-1 text-left hover:bg-accent/50 ${blocked ? "opacity-45" : ""}`}
                            >
                              <span className="text-ui-label text-foreground">
                                {t(label)}
                                {level === thinkLevel && <Check className="ml-1 inline size-3 text-primary" />}
                              </span>
                              <span className="text-ui-caption text-muted-foreground">{t(desc)}</span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <button
                        role="menuitem"
                        ref={thinkRowRef}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-accent/50"
                        onClick={() => setThinkPanel(true)}
                      >
                        <Brain className="size-3.5 shrink-0 text-primary" />
                        <span className="text-ui-label text-foreground">{t("思考级别")}</span>
                        <span className="ml-auto flex items-center gap-1 text-ui-caption text-muted-foreground">
                          {t(THINK_LEVELS.find(([level]) => level === thinkLevel)?.[1] ?? "自动")}
                          <ChevronRight className="size-3.5 shrink-0 opacity-60" />
                        </span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </Dropdown>
          )}

          {/* 提示词档位（效率开关）：刻意放在 models.length > 0 之外 ——
              没有模型时也要能切档。窄面板（<360px）下隐藏，避免把模型名挤到
              静默裁切；档位在设置页与 settings.json 里仍可改。 */}
          <div className="flex shrink-0 items-center gap-1 @max-[360px]:hidden">
            <Segmented
              ariaLabel={t("提示词档位")}
              options={[
                {
                  value: "steady",
                  label: t("平稳"),
                  title: t("平稳：使用默认规则，完整的探索与验证流程。"),
                },
                {
                  value: "strict",
                  label: t("严格"),
                  title: t("严格：先复现再修改，验证消费点与构建产物，修根因并如实报告。"),
                },
                {
                  value: "turbo",
                  label: t("速推"),
                  title: t("速推：优先快速产出，减少探索与反复确认，只跑相关验证。"),
                },
              ]}
              value={efficiencyMode}
              onChange={(value) => updateHostSetting({ efficiencyMode: value })}
            />
            <HelpTip label={t("档位说明")}>
              <span className="block">{t("平稳：使用默认规则，完整的探索与验证流程。")}</span>
              <span className="block">{t("严格：先复现再修改，验证消费点与构建产物，修根因并如实报告。")}</span>
              <span className="block">{t("速推：优先快速产出，减少探索与反复确认，只跑相关验证。")}</span>
            </HelpTip>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {/* 远程接续开关：仅机器人已启用时显示。刻意不受 controlsLocked /
              remoteTakeover 门控 —— 它是解冻的唯一出口，冻结自己会造成死锁。 */}
          {qqEnabled && (
            <Button
              variant={remoteTakeover ? "danger" : "canvas"}
              icon={remoteTakeover ? <Unplug className={ICON_INLINE} /> : <Radio className={ICON_INLINE} />}
              aria-label={remoteTakeover ? t("关闭接续") : t("远程接续")}
              title={remoteTakeover ? t("关闭远程接续，恢复本地操作") : t("开启后本地输入与审批将被冻结")}
              onClick={() => {
                if (remoteTakeover) {
                  // 关闭接续是解冻的唯一出口：先二次确认，确认后才真正 stop，
                  // 避免误触把远程会话断掉。start 路径无需确认。
                  setTakeoverConfirmOpen(true);
                } else {
                  send({ type: "qqTakeover", action: "start" });
                }
              }}
            >
              <span className="@max-[340px]:hidden">{remoteTakeover ? t("关闭接续") : t("远程接续")}</span>
            </Button>
          )}
          {/* 接管态下其余操作按钮水平收缩隐藏，只留下方的「关闭接续」作为
              解冻的唯一出口；用 CSS 过渡而非卸载 DOM，保持布局稳定。
              横向裁剪（overflow-x: clip）负责收起动画；垂直方向必须放行，
              否则 canvas 按钮 hover 时的 card-lift 抬升会被切掉上边框
              （左侧模型分区同一个坑，两处一起修）。 */}
          <div
            className={`flex items-center gap-1.5 overflow-x-clip overflow-y-visible transition-all duration-200 ${
              remoteTakeover ? "max-w-0 opacity-0" : "max-w-full opacity-100"
            }`}
          >
            {/* UI-audit 4.6: the wand only appears once there is something to
                enhance (or a rewrite to undo) — an always-present disabled
                button just widened the row. */}
            {(textAvailable || enhancing || enhanceAvailable) && (
              <Button
                variant="canvas"
                icon={enhancing ? <Loader2 className={`${ICON_INLINE} animate-spin`} /> : <Wand2 className={ICON_INLINE} />}
                className={enhanceAvailable ? "text-primary" : ""}
                aria-label={enhancing ? t("取消增强") : t("增强提示词")}
                title={
                  enhancing
                    ? t("正在增强，点击取消")
                    : enhanceAvailable
                      ? t("还原原始输入")
                      : t("增强提示词（AI 改写为更清晰的请求）")
                }
                disabled={!enhancing && (controlsLocked || (!textAvailable && !enhanceAvailable))}
                onClick={onEnhance}
              />
            )}
            <Button
              variant="canvas"
              icon={<Paperclip className={ICON_INLINE} />}
              aria-label={t("添加附件")}
              title={t("添加附件")}
              disabled={controlsLocked}
              onClick={onPickAttachments}
            />
            {/* 「压缩上下文」：主动发起一轮 `/compress`（与上下文警告 pill 的
                「立即压缩」共用宿主入口）。压缩中显示 spinner 并禁用；无 user
                块、会话未就绪、正在生成 / 正在停止时一律禁用。
                图标用 ChevronsDownUp（两枚相向的折角 = 折叠收拢）：旧的
                Minimize2 是「缩到角落」的斜箭头，读起来像最小化窗口，和
                「压缩上下文」完全对不上号；折角相向一眼就是「把内容折短」，
                且与左侧回形针、右侧纸飞机都不撞形。 */}
            <Button
              variant="canvas"
              icon={
                compressPending ? (
                  <Loader2 className={`${ICON_INLINE} animate-spin`} />
                ) : (
                  <ChevronsDownUp className={ICON_INLINE} />
                )
              }
              aria-label={t("压缩上下文，减少 token 占用")}
              title={t("压缩上下文，减少 token 占用")}
              aria-busy={compressPending || undefined}
              disabled={compressBlocked}
              onClick={onCompress}
            />
            {/* P1-7: stop and send share ONE slot (swap in place) — the old
                separate stop button made the primary action area jump every
                time a turn started/ended. Sending while generating stays on
                Enter, where the host enqueues the message (the textarea's
                enqueueMode placeholder says so); Stop is that independent
                action and takes this slot whenever a real turn runs. */}
            {canStop ? (
              <Button
                variant="emphasis"
                icon={stopPending ? <Loader2 className={`${ICON_INLINE} animate-spin`} /> : <Square className={ICON_INLINE} />}
                title={stopPending ? t("正在停止…") : t("停止生成")}
                aria-label={stopPending ? t("正在停止…") : t("停止生成")}
                aria-busy={stopPending || undefined}
                disabled={stopPending}
                onClick={onStop}
              >
                <span className="@max-[340px]:hidden">{stopPending ? t("正在停止…") : t("停止生成")}</span>
              </Button>
            ) : (
              <Button
                variant={enqueueMode ? "primary-soft" : "primary"}
                icon={enqueueMode ? <ListOrdered className={ICON_INLINE} /> : <SendHorizontal className={ICON_INLINE} />}
                title={enqueueMode ? t("排队发送 (Enter)") : t("发送 (Enter)")}
                disabled={sendBlocked || !hasPayload}
                onClick={onSubmit}
              >
                <span className="@max-[340px]:hidden">{enqueueMode ? t("排队") : t("发送")}</span>
              </Button>
            )}
          </div>
        </div>
      </div>
      {takeoverConfirmOpen && (
        <ConfirmDialog
          title={t("确认关闭远程接续？")}
          message={t("关闭后将恢复本地操作，远程用户将无法继续控制本会话。")}
          confirmLabel={t("确认关闭")}
          cancelLabel={t("取消")}
          onCancel={() => setTakeoverConfirmOpen(false)}
          onConfirm={() => {
            setTakeoverConfirmOpen(false);
            send({ type: "qqTakeover", action: "stop" });
          }}
        />
      )}
    </>
  );
}
