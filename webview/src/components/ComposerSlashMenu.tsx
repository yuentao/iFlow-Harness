import type { RefObject } from "react";
import type { SlashCommand } from "../../../shared/messages";
import { t } from "../i18n";

export interface ComposerSlashMenuProps {
  matches: SlashCommand[];
  activeIndex: number;
  activeRef: RefObject<HTMLButtonElement | null>;
  onPick: (name: string) => void;
}

/**
 * Slash-command popup: all prefix matches, keyboard navigable from the
 * textarea in Composer (which owns `onKeyDown`). The ref lets that navigation
 * scroll the active row into view when the popup overflows.
 */
export function ComposerSlashMenu({ matches, activeIndex, activeRef, onPick }: ComposerSlashMenuProps) {
  if (matches.length === 0) return null;
  return (
    <div className="acrylic-pop shadow-float dropdown-in absolute inset-x-3 bottom-full z-20 mb-1 max-h-56 overflow-y-auto rounded-xl border border-border">
      {matches.map((c, i) => (
        <button
          key={c.name}
          ref={i === activeIndex ? activeRef : undefined}
          className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-ui-label ${
            i === activeIndex ? "bg-accent/70" : "hover:bg-accent/50"
          }`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onPick(c.name)}
        >
          {/* The command name must not wrap: a long skill name ("skill
              code-review") used to break the row into three lines, so the
              rows had ragged heights and the "Tab 补全" hint was squeezed
              into a vertical strip. The name keeps its own width (only
              ellipsised when it exceeds the row), the description takes
              the rest and truncates, the hint stays on one line. */}
          <span className="max-w-[62%] shrink-0 truncate font-mono text-primary" title={`/${c.name}`}>
            /{c.name}
          </span>
          {/* truncate 必配 title：省略号里的原文只有 hover 才拿得到 */}
          <span
            className="min-w-0 flex-1 truncate text-ui-caption text-muted-foreground"
            title={c.description ?? undefined}
          >
            {c.description}
          </span>
          {i === activeIndex && (
            <kbd className="ml-auto shrink-0 whitespace-nowrap rounded border border-border px-1 font-mono text-ui-micro text-muted-foreground">
              {t("Tab 补全")}
            </kbd>
          )}
        </button>
      ))}
    </div>
  );
}
