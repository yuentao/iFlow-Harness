import { Loader2, Sparkles, X } from "lucide-react";
import { t } from "../i18n";
import { CANVAS_CHIP, ICON_INLINE, IconButton } from "./ui";

export interface ComposerSuggestionsProps {
  suggestions: string[] | undefined;
  suggestionsLoading: boolean;
  suggestionsHidden: boolean;
  remoteTakeover: boolean;
  onDismiss: () => void;
  onApply: (value: string) => void;
}

/**
 * Turn-end next-step suggestions: a loading pill in the chips' slot plus the
 * candidate-word chips from one dedicated model call. Click inserts at the
 * caret; only the close button (or the host clearing the batch on send)
 * retires the row.
 */
export function ComposerSuggestions({
  suggestions,
  suggestionsLoading,
  suggestionsHidden,
  remoteTakeover,
  onDismiss,
  onApply,
}: ComposerSuggestionsProps) {
  return (
    <>
      {/* Turn-end prediction in flight: the pill sits in the chips' slot so
          the wait is visible instead of the row appearing from nowhere. */}
      {suggestionsLoading && (suggestions?.length ?? 0) === 0 && !suggestionsHidden && (
        <div
          className={`flex items-center gap-1 rounded-lg border border-border bg-surface/80 px-2 text-ui-caption text-muted-foreground shadow-card transition-all duration-200 ${
            remoteTakeover ? "mb-0 max-h-0 overflow-hidden py-0 opacity-0 pointer-events-none" : "mb-2 py-1"
          }`}
          aria-label={t("正在想下一步建议…")}
        >
          <Loader2 className="size-3 shrink-0 animate-spin" />
          <span className="min-w-0 flex-1 truncate">{t("正在想下一步建议…")}</span>
        </div>
      )}

      {/* Turn-end next-step suggestions: candidate-word chips from one
          dedicated model call. Click inserts at the caret and keeps the rest
          of the batch on screen; only the close button (or the host clearing
          the batch when the user actually sends) retires the row. */}
      {suggestions && suggestions.length > 0 && !suggestionsHidden && (
        <div
          className={`flex flex-wrap items-center gap-1.5 transition-all duration-200 ${
            remoteTakeover ? "mb-0 max-h-0 overflow-hidden py-0 opacity-0 pointer-events-none" : "mb-2"
          }`}
          aria-label={t("iFlow 猜的下一步，点一下填进输入框")}
        >
          <span className="inline-flex shrink-0 items-center gap-1 text-ui-caption text-muted-foreground">
            <Sparkles className="size-3" />
            {t("建议")}
          </span>
          {/* UI-audit 4.6: neutral chips (primary used to compete with the send
              button for attention) and at most 3 candidates. */}
          {suggestions.slice(0, 3).map((s) => (
            <button
              key={s}
              className={CANVAS_CHIP}
              title={t("iFlow 猜的下一步，点一下填进输入框")}
              onClick={() => onApply(s)}
            >
              {/* truncate 与 title 成对：省略号里的建议全文只有 hover 拿得到。
                  外层按钮的 title 说的是「点一下填进输入框」这个动作，不是建议本身。 */}
              <span className="truncate" title={s}>
                {s}
              </span>
            </button>
          ))}
          <IconButton
            icon={<X className={ICON_INLINE} />}
            label={t("关闭建议")}
            size="sm"
            className="ml-auto"
            onClick={onDismiss}
          />
        </div>
      )}
    </>
  );
}
