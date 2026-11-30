# 模块 webview/src/components/ui.tsx

- 路径: webview/src/components/ui.tsx
- 符号数: 72

## Responsibility

- 由源文件 `webview/src/components/ui.tsx` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../i18n (webview/src/components/ui.tsx:47)
- ../store (webview/src/components/ui.tsx:46)
- lucide-react (webview/src/components/ui.tsx:45)
- react (webview/src/components/ui.tsx:20)
- react-dom (webview/src/components/ui.tsx:21)

## Contract

### 关键导出

- ActionRow | function | export function ActionRow({ children, className = "" }: { children: ReactNode; className?: string }) {
- BTN | const | export const BTN =
- BTN_DANGER | const | export const BTN_DANGER =
- BTN_DANGER_SM | const | export const BTN_DANGER_SM =
- BTN_EMPHASIS | const | export const BTN_EMPHASIS =
- BTN_EMPHASIS_SM | const | export const BTN_EMPHASIS_SM =
- BTN_INPUT | const | export const BTN_INPUT =
- BTN_SM | const | export const BTN_SM =
- Button | function | export function Button({
- ButtonSize | type | export type ButtonSize = "md" | "sm";
- ButtonVariant | type | export type ButtonVariant =
- CANVAS_BTN | const | export const CANVAS_BTN =
- CANVAS_BTN_SM | const | export const CANVAS_BTN_SM =
- CANVAS_CHIP | const | export const CANVAS_CHIP =
- Checkbox | function | export function Checkbox({
- Chip | function | export function Chip({
- CommitNumberInput | function | export function CommitNumberInput({
- CommitTextArea | function | export function CommitTextArea({
- CommitTextInput | function | export function CommitTextInput({
- ConfirmDialog | function | export function ConfirmDialog({
- CountdownBar | function | export function CountdownBar({
- CountdownSeconds | function | export function CountdownSeconds({ deadline }: { deadline: number }) {
- DANGER_SOFT | const | export const DANGER_SOFT =
- DANGER_SOFT_SM | const | export const DANGER_SOFT_SM =
- DisclosureButton | function | export function DisclosureButton({
- Dropdown | function | export function Dropdown({
- EmptyState | function | export function EmptyState({
- Field | function | export function Field({
- FieldLabel | function | export function FieldLabel({ required = false, children }: { required?: boolean; children: ReactNode }) {
- FileRef | function | export function FileRef({ path, line, toolCallId }: { path: string; line?: number | null; toolCallId?: string }) {
- FloatChip | function | export function FloatChip({
- FloatPill | function | export function FloatPill({
- FloatTone | type | export type FloatTone = "neutral" | "primary" | "warning" | "danger" | "decision";
- GHOST_BTN | const | export const GHOST_BTN =
- HelpTip | function | export function HelpTip({
- Hint | function | export function Hint({ children, className = "" }: { children: ReactNode; className?: string }) {
- ICON_DISPLAY | const | export const ICON_DISPLAY = "size-5";
- ICON_INLINE | const | export const ICON_INLINE = "size-3.5";
- ICON_TOOLBAR | const | export const ICON_TOOLBAR = "size-4";
- IconButton | function | export function IconButton({
- ImageLightbox | function | export function ImageLightbox({
- LinesCommitTextArea | function | export function LinesCommitTextArea({
- MenuItem | function | export function MenuItem({
- ModalShell | function | export function ModalShell({
- OptionCard | function | export function OptionCard({
- OptionGroup | function | export function OptionGroup({
- PRIMARY_SOFT | const | export const PRIMARY_SOFT =
- PRIMARY_SOFT_SM | const | export const PRIMARY_SOFT_SM =
- SAVE_BTN | const | export const SAVE_BTN =
- SAVE_BTN_SM | const | export const SAVE_BTN_SM =
- SearchInput | function | export function SearchInput({
- Segmented | function | export function Segmented<T extends string>({
- Select | function | export function Select({
- SelectOption | type | export type SelectOption = { value: string; label: string; description?: string; disabled?: boolean };
- SettingsDisclosure | function | export function SettingsDisclosure({
- SettingsGroup | function | export function SettingsGroup({
- SettingsRow | function | export function SettingsRow({
- Slider | function | export function Slider({
- Switch | function | export function Switch({
- TabButton | function | export function TabButton({
- TextArea | function | export function TextArea({
- TextInput | function | export function TextInput({
- ToastStack | function | export function ToastStack({
- ToggleChip | function | export function ToggleChip({
- ToolbarRow | function | export function ToolbarRow({ children, className = "" }: { children: ReactNode; className?: string }) {
- WARNING_SOFT | const | export const WARNING_SOFT =
- WARNING_SOFT_SM | const | export const WARNING_SOFT_SM =
- formatCountdown | function | export function formatCountdown(remainingMs: number): string {
- fuzzyScore | function | export function fuzzyScore(query: string, target: string): number | null {
- getFocusable | function | export function getFocusable(container: HTMLElement): HTMLElement[] {
- rovingTabKeyDown | function | export function rovingTabKeyDown<T extends string>(
- useCountdown | function | export function useCountdown(deadline: number, timeoutMs: number): {

### 显著依赖

- ../i18n | webview/src/components/ui.tsx:47
- ../store | webview/src/components/ui.tsx:46
- lucide-react | webview/src/components/ui.tsx:45
- react | webview/src/components/ui.tsx:20
- react-dom | webview/src/components/ui.tsx:21

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `webview/src/components/ui.tsx` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
