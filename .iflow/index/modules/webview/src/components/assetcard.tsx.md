## Responsibility
设置页资产管理分区，支持命令/技能等资产的浏览、编辑、创建、删除与生成。
## Coupled files
未在摘录中确认直接耦合的已变更文件。
## Contract
导出 AssetSection；通过 useChat send 发送 saveAsset/createAsset/generateAsset 等消息。
## Invariants
编辑需处理 hash 冲突；删除前需确认。