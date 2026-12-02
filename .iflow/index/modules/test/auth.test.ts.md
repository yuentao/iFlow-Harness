# test/auth.test.ts

## Responsibility
测试认证凭据存储、校验、配置文件管理与密钥脱敏相关函数。

## Coupled files
依赖 src/ 下 acp/auth、shared/ 下 validateAuthForm 及 vitest。

## Contract
使用内存 SecretStore 替身验证凭据读写清除、异常载荷容错及 baseUrl 规范化。

## Invariants
空存储或非法 JSON 载荷下 loadCredentials 必须返回 null，不得抛出异常。