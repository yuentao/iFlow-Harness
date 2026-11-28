import { FolderTree } from "lucide-react";
import type { SessionWorkspaceRootsUi, WebviewToHost } from "../../../shared/messages";
import { t } from "../i18n";
import { Chip, ToggleChip } from "./ui";

export interface ComposerWorkspaceRootsProps {
  workspaceRoots: SessionWorkspaceRootsUi | null;
  send: (msg: WebviewToHost) => void;
}

/**
 * Multi-repo target-root selector. Only rendered when the workspace has more
 * than one root; selection writes back to the host and affects only NEW
 * sessions (existing sessions keep their roots/cwd).
 */
export function ComposerWorkspaceRoots({ workspaceRoots, send }: ComposerWorkspaceRootsProps) {
  if (!workspaceRoots || workspaceRoots.roots.length <= 1) return null;
  return (
    <div className="mb-2 flex flex-wrap items-center gap-1.5" aria-label={t("目标根（多仓库）")}>
      <span className="inline-flex shrink-0 items-center gap-1 text-ui-caption text-muted-foreground">
        <FolderTree className="size-3" />
        {t("目标根")}
      </span>
      {workspaceRoots.roots.map((root) => {
        const active = workspaceRoots.selected.includes(root.path);
        return (
          <ToggleChip
            key={root.path}
            active={active}
            mono
            title={root.path}
            aria-label={t("目标根 {0}", root.name)}
            onClick={() => {
              // 至少保留一个根：取消最后一个等于「只剩 cwd」，语义容易被
              // 误读成「工作区丢了」，宿主也会把空选择归一为全量根。
              if (active && workspaceRoots.selected.length <= 1) return;
              const next = active
                ? workspaceRoots.selected.filter((p) => p !== root.path)
                : [...workspaceRoots.selected, root.path];
              send({ type: "setSessionRoots", roots: next });
            }}
          >
            {root.name}
          </ToggleChip>
        );
      })}
      {workspaceRoots.pendingChange && (
        <Chip tone="info" title={t("根变更对已建立的会话无效，新建会话后生效")}>
          {t("新会话生效")}
        </Chip>
      )}
    </div>
  );
}