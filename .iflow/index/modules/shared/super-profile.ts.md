# 模块 shared/super-profile.ts

- 路径: shared/super-profile.ts
- 符号数: 12

## Responsibility

- 由源文件 `shared/super-profile.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- shared/super-profile.ts

## Contract

### 关键导出

- SuperApiProfile | interface | export interface SuperApiProfile {
- SuperApiSpec | interface | export interface SuperApiSpec {
- SuperApiSpecInput | interface | export interface SuperApiSpecInput extends SuperEndpointInput, SuperModelInput {}
- SuperEndpoint | interface | export interface SuperEndpoint {
- SuperEndpointInput | interface | export interface SuperEndpointInput {
- SuperEndpointSource | type | export type SuperEndpointSource =
- SuperModelInput | interface | export interface SuperModelInput {
- SuperModelResolution | interface | export interface SuperModelResolution {
- SuperModelSource | type | export type SuperModelSource =
- resolveSuperApiSpec | function | export function resolveSuperApiSpec(input: SuperApiSpecInput): SuperApiSpec {
- resolveSuperEndpoint | function | export function resolveSuperEndpoint(input: SuperEndpointInput): SuperEndpoint | null {
- resolveSuperModel | function | export function resolveSuperModel(input: SuperModelInput): SuperModelResolution {

### 显著依赖

- (none)

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `shared/super-profile.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
