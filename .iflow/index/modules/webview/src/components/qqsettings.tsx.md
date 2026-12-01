## Responsibility
QQ 设置面板：远程策略、结果详情、访问名单增删改、扫码登录与托管状态展示。
## Coupled files
依赖 `shared/messages` 的 `QqSettingsUi`、`QqAllowEntry`、`HostToWebview`。
## Contract
导出 `QqSettings`、`QqSettingsProps`、`QqRemotePolicy`、`QqResultDetail`、`QrAction`、`QqSettingsValue`。
## Invariants
访问名单编辑需处理草稿、取消、删除确认；扫码状态由 `QqManagedStatus` 阶段驱动；未绑定/错误态显示提示。