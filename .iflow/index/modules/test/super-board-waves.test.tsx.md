## Responsibility
jsdom 回归：看板「按波次」与「诊断」视图，含运行组与组级汇总。

## Coupled files
依赖 `shared/super-board` 与 `webview/src/components/SuperAgentBoard`；mock store 与 i18n。

## Contract
校验波次标签页、组展开、诊断条目、波次标记、尝试次数与失败分类文案。

## Invariants
旧会话缺 runId/wave/attempts/lastError/diagnostics 时不出现 undefined、NaN 或非法文案。