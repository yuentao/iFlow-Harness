## Responsibility
QQ 设置面板。管理远程策略、结果详情、允许列表增删改、扫码登录、官方机器人接入与解绑。
## Coupled files
依赖 shared messages、i18n、ui、store；与设置模态框的 qq 标签页配合。
## Contract
导出 QqSettings、QqSettingsProps、QqSettingsValue、QqRemotePolicy、QqResultDetail、QqLoginQr、QqManagedStatus、QrAction；使用 QqSettingsPatch、QqAllowEntry。
## Invariants
托管阶段由 qqManagedStatus.phase 驱动；未授权或未连接时限制操作；列表编辑切换前需 flush 草稿。