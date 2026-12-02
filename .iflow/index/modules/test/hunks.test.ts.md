## Responsibility
逐 hunk keep/revert 用例：验证 `computeHunks`、`replayHunks`、`diffRows` 与 `HUNK_MAX` 的行为。

## Coupled files
`shared/hunks.js`、`shared/messages.js`（`DiffHunkUi`）。

## Contract
内部 `expectedReplay(oldText, newText, hunks, keep)` 为独立 oracle，仅由 `diffRows` 与 hunk 归属推导。

## Invariants
无变更返回空 hunk 列表。单行替换为一个 hunk 且行号 1。远处改动拆成可独立决定的 hunk。CRLF 与中文文本保持正确。