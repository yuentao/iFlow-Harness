## Responsibility
验证按 hunk 的保留/回退计算，覆盖 `computeHunks`、`diffRows`、`replayHunks` 与 `HUNK_MAX`。
## Coupled files
依赖 `shared/hunks` 与 `DiffHunkUi` 类型；用 `diffRows` 对齐结果作为独立 oracle 校验 hunk 范围。
## Contract
断言无变化返回空列表；单行替换为一个 hunk；远距离修改拆成独立 hunk；保留/回退重放得到期望文本。
## Invariants
hunk 判定按行范围包含关系；重放保持未修改行；CRLF 与末尾换行等边界不得错位；覆盖 `HUNK_MAX` 边界。