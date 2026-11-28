import type { RefObject } from "react";
import { AlertTriangle, Folder as FolderIcon, Loader2 } from "lucide-react";
import type { FileHitUi } from "../../../shared/messages";
import { t } from "../i18n";

export interface MentionSourceAction {
  kind: "problems" | "git" | "terminal" | "url";
  keyword: string;
  icon: typeof AlertTriangle;
  label: string;
  ready: boolean;
}

export interface ComposerMentionMenuProps {
  mentionQuery: string | null;
  sourceActions: MentionSourceAction[];
  mentionKind: "file" | "folder" | "url";
  mentionHits: FileHitUi[];
  mentionIndex: number;
  mentionActiveRef: RefObject<HTMLButtonElement | null>;
  mentionSearching: boolean;
  onSource: (kind: MentionSourceAction["kind"]) => void;
  onHit: (path: string) => void;
}

/**
 * @-mention popup: source-action rows (@problems / @git / @url) first, then
 * file or folder hits. Selecting a source resolves a context card via the
 * host instead of inserting text. Keyboard navigation lives in the Composer
 * textarea; the ref lets it scroll the active row into view.
 */
export function ComposerMentionMenu({
  mentionQuery,
  sourceActions,
  mentionKind,
  mentionHits,
  mentionIndex,
  mentionActiveRef,
  mentionSearching,
  onSource,
  onHit,
}: ComposerMentionMenuProps) {
  if (mentionQuery === null) return null;
  return (
    <div className="acrylic-pop shadow-float dropdown-in absolute inset-x-3 bottom-full z-20 mb-1 max-h-56 overflow-y-auto rounded-xl border border-border">
      {sourceActions.map((a, i) => {
        const Icon = a.icon;
        return (
          <button
            key={`src-${a.kind}`}
            ref={i === mentionIndex ? mentionActiveRef : undefined}
            className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-ui-label ${
              i === mentionIndex ? "bg-accent/70" : "hover:bg-accent/50"
            }`}
            onMouseDown={(e) => {
              e.preventDefault();
              onSource(a.kind);
            }}
          >
            <Icon className="size-3.5 shrink-0 text-primary" />
            <span className="font-mono text-ui-caption text-primary">
              @{a.kind === "url" ? `url:${a.label}` : a.keyword}
            </span>
            <span className="truncate text-ui-caption text-muted-foreground" title={a.label}>
              {a.label}
            </span>
          </button>
        );
      })}
      {mentionKind !== "url" && mentionHits.length === 0 && sourceActions.length === 0 && (
        <div className="flex items-center gap-1.5 px-3 py-1.5 text-ui-label text-muted-foreground" aria-live="polite">
          {mentionSearching ? (
            <>
              <Loader2 className="size-3 shrink-0 animate-spin" />
              {t("搜索中…")}
            </>
          ) : mentionKind === "folder" ? (
            t("无匹配文件夹")
          ) : (
            t("无匹配文件")
          )}
        </div>
      )}
      {mentionKind !== "url" &&
        mentionHits.map((hit, i) => {
          const idx = sourceActions.length + i;
          const dir = hit.path.split("/").slice(0, -1).join("/");
          return (
            <button
              key={hit.path}
              ref={idx === mentionIndex ? mentionActiveRef : undefined}
              className={`flex w-full items-baseline gap-1 px-3 py-1.5 text-left text-ui-label ${
                idx === mentionIndex ? "bg-accent/70" : "hover:bg-accent/50"
              }`}
              onMouseDown={(e) => {
                e.preventDefault();
                onHit(hit.path);
              }}
            >
              {mentionKind === "folder" && <FolderIcon className="size-3 shrink-0 self-center text-primary" />}
              {dir && (
                <span className="min-w-0 truncate text-ui-caption text-muted-foreground" title={dir}>
                  {dir}/
                </span>
              )}
              {/* break-all: an unbroken long basename would otherwise force
                  horizontal scroll on the max-h-56 popup (single-axis overflow
                  makes the other axis auto). */}
              <span className="break-all font-medium">{hit.path.split("/").pop()}</span>
            </button>
          );
        })}
    </div>
  );
}
