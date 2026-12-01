## Responsibility
验证 /init 统一卡片各阶段收进同一卡片，且任何阶段无最小化按钮；检查标题、进度条、计数与终态。
## Coupled files
webview/src/components/InitIndexCard；test/helpers/store-mock。
## Contract
通过 window message 投递 initIndexProgress；注入 systemKind=init-index 状态行；断言 role=progressbar 与文案。
## Invariants
使用 jsdom；默认 4 批 running；进行中/跳过/完成/失败共用卡片。