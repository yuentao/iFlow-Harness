## Responsibility
Tests QQ main turn injection, user questions, report turn capture, and super report prompt overrides.
## Coupled files
`src/panel/panel.js`
## Contract
Exercises `injectQqMainTurn`, `userQuestionsFromAgent`, `captureQqReportTurnText`, and `buildSuperReportPrompt` with fakes.
## Invariants
Uses temp storage and iflow home dirs; preserves report anchors; gates readonly tasks.