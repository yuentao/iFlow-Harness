## Responsibility
钉住 locale → 标题提示词约束 → 生成后校验 → 一次重试或回退 的会话标题语言链路。

## Coupled files
shared/turn-followup.ts
shared/session-state.ts

## Contract
覆盖 zh-cn、zh-CN、zh-tw、ja、ko、ru、ar、en、fr 与缺省 locale；断言 8-20 字符或 6-10 词约束。

## Invariants
标题语言只读 locale，不从请求文本推断；语言不符时重试一次再回退 clampSessionLabel。
