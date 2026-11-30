# 模块 src/panel/worktree.ts

- 路径: src/panel/worktree.ts
- 符号数: 81

## Responsibility

- 由源文件 `src/panel/worktree.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../memory/init-index.js (src/panel/worktree.ts:66)
- node:child_process (src/panel/worktree.ts:41)
- node:crypto (src/panel/worktree.ts:40)
- node:fs (src/panel/worktree.ts:43)
- node:fs/promises (src/panel/worktree.ts:59)
- node:os (src/panel/worktree.ts:39)
- node:path (src/panel/worktree.ts:38)
- node:util (src/panel/worktree.ts:42)

## Contract

### 关键导出

- DEPENDENCIES_DIR | const | export const DEPENDENCIES_DIR = "node_modules";
- DependencyPresetFs | interface | export interface DependencyPresetFs {
- DependencyPresetResult | interface | export interface DependencyPresetResult {
- DependencyPresetSkip | type | export type DependencyPresetSkip = "no-source" | "already-present" | "not-ignored";
- DirtyBackupMergeDeps | interface | export interface DirtyBackupMergeDeps extends ManagedBlockMergeDeps {
- DirtyBackupMergeFailure | interface | export interface DirtyBackupMergeFailure {
- DirtyBackupMergeResult | type | export type DirtyBackupMergeResult = DirtyBackupMergeSuccess | DirtyBackupMergeFailure;
- DirtyBackupMergeSuccess | interface | export interface DirtyBackupMergeSuccess {
- GH_PROBE_FAILURE_TTL_MS | const | export const GH_PROBE_FAILURE_TTL_MS = 60_000;
- GhProbeDeps | interface | export interface GhProbeDeps {
- GitRepoProbe | interface | export interface GitRepoProbe {
- LinkTreeStats | interface | export interface LinkTreeStats {
- MAX_MERGE_BACKUPS | const | export const MAX_MERGE_BACKUPS = 10;
- ManagedBlockMergeDeps | interface | export interface ManagedBlockMergeDeps extends WorktreeMergeDeps {
- ManagedBlockMergeSuccess | interface | export interface ManagedBlockMergeSuccess {
- MergeBackupRootTestOverride | type | export type MergeBackupRootTestOverride = (repoRoot: string) => string;
- MergeInProgress | type | export type MergeInProgress = "merge" | "rebase" | "cherry-pick" | "revert" | "sequencer";
- MergePreview | interface | export interface MergePreview {
- SUPER_BRANCH_PREFIX | const | export const SUPER_BRANCH_PREFIX = "iflow/super/";
- SuperWorktreeRootOptions | interface | export interface SuperWorktreeRootOptions extends SuperWorktreeRootSafetyOptions {
- SuperWorktreeRootProbe | interface | export interface SuperWorktreeRootProbe {
- SuperWorktreeRootResolution | interface | export interface SuperWorktreeRootResolution {
- SuperWorktreeRootSafetyOptions | interface | export interface SuperWorktreeRootSafetyOptions {
- SuperWorktreeRootTestOverride | type | export type SuperWorktreeRootTestOverride = (repoRoot: string) => string;
- WORKTREE_CREATE_TIMEOUT_MS | const | export const WORKTREE_CREATE_TIMEOUT_MS = 120_000;
- WorkingTreeState | interface | export interface WorkingTreeState {
- WorktreeCommitResult | interface | export interface WorktreeCommitResult {
- WorktreeCreateDeps | interface | export interface WorktreeCreateDeps {
- WorktreeCreateResult | interface | export interface WorktreeCreateResult {
- WorktreeGitRunner | type | export type WorktreeGitRunner = (
- WorktreeMergeDeps | interface | export interface WorktreeMergeDeps {
- WorktreeRemoveOptions | interface | export interface WorktreeRemoveOptions {
- WorktreeRemoveResult | interface | export interface WorktreeRemoveResult {
- WorktreeState | interface | export interface WorktreeState {
- branchHasUnmergedCommits | function | export async function branchHasUnmergedCommits(options: {
- commitWorktree | function | export async function commitWorktree(options: {
- comparisonPathKey | function | export async function comparisonPathKey(p: string): Promise<string> {
- createPullRequest | function | export async function createPullRequest(options: {
- createWorktree | function | export async function createWorktree(options: {
- currentBranch | function | export async function currentBranch(repoRoot: string): Promise<string | null> {
- deleteSuperBranch | function | export async function deleteSuperBranch(repoRoot: string, branch: string): Promise<boolean> {
- detectInProgress | function | export async function detectInProgress(
- discardFailedWorktree | function | export async function discardFailedWorktree(options: {
- ensureSuperIsolationIgnored | function | export async function ensureSuperIsolationIgnored(repoRoot: string): Promise<void> {
- externalSuperWorktreeRoot | function | export function externalSuperWorktreeRoot(repoRoot: string): string {
- findManagedBlockOnlyPaths | function | export async function findManagedBlockOnlyPaths(
- ghAvailable | function | export function ghAvailable(deps?: GhProbeDeps): Promise<boolean> {
- homeSuperWorktreeRoot | function | export function homeSuperWorktreeRoot(
- inspectWorkingTree | function | export async function inspectWorkingTree(repoRoot: string): Promise<WorkingTreeState> {
- inspectWorktreeState | function | export async function inspectWorktreeState(worktreePath: string): Promise<WorktreeState> {
- isBranchMerged | function | export async function isBranchMerged(options: {
- isSuperWorktreeRootSafe | function | export function isSuperWorktreeRootSafe(
- isSuperWorktreeRootSafeAt | function | export function isSuperWorktreeRootSafeAt(
- linkDependencyTree | function | export async function linkDependencyTree(
- listSuperBranches | function | export async function listSuperBranches(repoRoot: string): Promise<string[]> {
- listUntrackedPaths | function | export async function listUntrackedPaths(repoRoot: string): Promise<string[]> {
- listWorktrees | function | export async function listWorktrees(repoRoot: string): Promise<{ path: string; branch: string | null }[]> {
- mergeBackupRoot | function | export function mergeBackupRoot(
- mergeBranch | function | export async function mergeBranch(options: {
- mergeBranchWithDirtyBackups | function | export async function mergeBranchWithDirtyBackups(options: {
- mergeBranchWithManagedBlock | function | export async function mergeBranchWithManagedBlock(options: {
- presetWorktreeDependencies | function | export async function presetWorktreeDependencies(options: {
- previewMerge | function | export async function previewMerge(options: {
- probeGitRepo | function | export async function probeGitRepo(repoRoot: string): Promise<GitRepoProbe> {
- pruneWorktrees | function | export async function pruneWorktrees(repoRoot: string): Promise<void> {
- pushBranch | function | export async function pushBranch(options: {
- remoteOriginUrl | function | export async function remoteOriginUrl(repoRoot: string): Promise<string | null> {
- removeWorktree | function | export async function removeWorktree(
- resetGhProbeForTests | function | export function resetGhProbeForTests(): void {
- resolveSuperWorktreeRoot | function | export function resolveSuperWorktreeRoot(
- sanitizeWorktreeName | function | export function sanitizeWorktreeName(raw: string): string {
- setMergeBackupRootForTests | function | export function setMergeBackupRootForTests(
- setSuperWorktreeRootForTests | function | export function setSuperWorktreeRootForTests(
- superBranchName | function | export function superBranchName(slug: string): string {
- superGlobalDir | function | export function superGlobalDir(): string {
- superIsolationDir | function | export function superIsolationDir(
- superRepoKey | function | export function superRepoKey(repoRoot: string): string {
- superWorktreeRoot | function | export function superWorktreeRoot(repoRoot: string): string {
- superWorktreeRoots | function | export function superWorktreeRoots(repoRoot: string): string[] {
- worktreeHasUncommittedChanges | function | export async function worktreeHasUncommittedChanges(worktreePath: string): Promise<boolean> {
- worktreePathFor | function | export function worktreePathFor(repoRoot: string, slug: string, unique: string): string {

### 显著依赖

- ../memory/init-index.js | src/panel/worktree.ts:66
- node:child_process | src/panel/worktree.ts:41
- node:crypto | src/panel/worktree.ts:40
- node:fs | src/panel/worktree.ts:43
- node:fs/promises | src/panel/worktree.ts:59
- node:os | src/panel/worktree.ts:39
- node:path | src/panel/worktree.ts:38
- node:util | src/panel/worktree.ts:42

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/panel/worktree.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
