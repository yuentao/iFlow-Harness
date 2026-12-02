## Responsibility
jsdom UX 回归（P1-1/P1-2/P2-1..P2-6）：needsAction 可见性、确认/忙态色调、术语、窄屏收缩、排队耗时口径、重试 tooltip。

## Coupled files
`webview/src/components/SuperAgentBoard.tsx`
`shared/super-agent.ts`

## Contract
与 super-board-surface 共用 store/i18n mock；通过 alertdialog aria-label 定位确认框，断言 textContent 与 aria-label。

## Invariants
语义断言不依赖像素；合并/中断确认框标签为「合并超流体分支」「中断超流体」。