# test/panel-qq-main.test.ts

## Responsibility
Vitest suite for QQ main-session turns. Covers injectQqMainTurn, userQuestionsFromAgent routing, captureQqReportTurnText and buildSuperReportPrompt.

## Coupled files
`src/panel/panel.js` (ChatPanel). `test/vscode-stub.js` (setConfigOverrides). QqTask, SuperSessionUi, SuperReport and SuperReportPrompt fixtures are used here.

## Contract
No exports; suite registers via describe/it. Helpers fakeSendPrompt and InjectCall shape sendPrompt stubs with start/reject behaviour. Reaches internals through a PanelInternals cast.

## Invariants
Injected sendPrompt never hits the network. pendingSuperReportPrompts entries are matched by mainSessionId. Question forwarding goes to forwardMain or forwardChild depending on scope.