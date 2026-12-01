## Responsibility
jsdom 看板 UX 回归：钉语义而非像素。
## Coupled files
shared/super-agent；webview/src/components/SuperAgentBoard
## Contract
needsAction 可见、确认/忙态色调、术语、窄屏收缩、排队耗时口径、重试 tooltip。
## Invariants
与 test/super-board-surface.test.tsx 共用 store/i18n mock；断言限定语义。