# 模块 shared/super-timeline.ts

- 路径: shared/super-timeline.ts
- 符号数: 23

## Responsibility

- 由源文件 `shared/super-timeline.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ./super-agent.js (shared/super-timeline.ts:24)

## Contract

### 关键导出

- SUPER_TIMELINE_FADE_RATIO | const | export const SUPER_TIMELINE_FADE_RATIO = 0.15;
- SUPER_TIMELINE_NODE_PITCH | const | export const SUPER_TIMELINE_NODE_PITCH = 88;
- SUPER_TIMELINE_NODE_SIZE | const | export const SUPER_TIMELINE_NODE_SIZE = 22;
- SUPER_TODO_DETAIL_SEP | const | export const SUPER_TODO_DETAIL_SEP = " · ";
- SuperTimelineEdgeHint | interface | export interface SuperTimelineEdgeHint {
- SuperTimelineEdgeHintLabel | interface | export interface SuperTimelineEdgeHintLabel {
- SuperTimelineFocusLayout | interface | export interface SuperTimelineFocusLayout {
- SuperTimelineGeometry | interface | export interface SuperTimelineGeometry {
- SuperTimelineKind | type | export type SuperTimelineKind =
- SuperTimelineNode | interface | export interface SuperTimelineNode {
- SuperTimelineProgress | interface | export interface SuperTimelineProgress {
- SuperTimelineTone | type | export type SuperTimelineTone = "done" | "current" | "failed" | "idle";
- computeSuperTimelineEdgeHints | function | export function computeSuperTimelineEdgeHints(params: {
- computeSuperTimelineTranslateX | function | export function computeSuperTimelineTranslateX(params: {
- deriveSuperTimeline | function | export function deriveSuperTimeline(session: SuperSessionUi): SuperTimelineNode[] {
- describeSuperTimelineFacts | function | export function describeSuperTimelineFacts(session: SuperSessionUi): string {
- estimateSuperTimelineGeometry | function | export function estimateSuperTimelineGeometry(
- isCriticalTimelineNode | function | export function isCriticalTimelineNode(node: SuperTimelineNode): boolean {
- layoutSuperTimelineFocus | function | export function layoutSuperTimelineFocus(params: {
- summarizeSuperTimelineProgress | function | export function summarizeSuperTimelineProgress(
- superTimelineTrackPadding | function | export function superTimelineTrackPadding(viewportWidth: number): number {
- superTodoPriorityLabel | function | export function superTodoPriorityLabel(priority: NonNullable<SuperTodoUi["priority"]>): string {
- superTodoStatusLabel | function | export function superTodoStatusLabel(status: SuperTodoUi["status"]): string {

### 显著依赖

- ./super-agent.js | shared/super-timeline.ts:24

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `shared/super-timeline.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
