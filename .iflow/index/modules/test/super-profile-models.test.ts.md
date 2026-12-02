## Responsibility
回归测试：超流体链路的独立 API 配置与模型，协议与数据通道端到端。

## Coupled files
- `test/super-profile-models.test.ts`
- `src/panel/panel.ts`

## Contract
用本地假 HTTP server 拉取 Profile baseUrl 的模型列表，不连外网。断言端点不可达返回空列表、不抛错、不回退内建目录；设置写入与应用回声。

## Invariants
