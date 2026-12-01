## Responsibility
jsdom UX 回归：needsAction 可见性、确认与忙态色调、术语、窄屏收缩、排队耗时口径、重试 tooltip。

## Coupled files
webview/src/components/SuperAgentBoard.tsx；shared/super-agent.ts；test/super-board-surface.test.tsx

## Contract
与 super-board-surface.test.tsx 共用同一套 store / i18n mock；只钉语义不钉像素；对话框按 aria-label 定位。

## Invariants
通知区使用 aria-live="polite"；确认与中断对话框各自可定位；忙态与确认态色调可区分。