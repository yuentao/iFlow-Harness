## Responsibility
Defines npm build and webview watch tasks for VS Code.
## Coupled files
`package.json`, `.vscode/launch.json`.
## Contract
npm: build runs npm run build; npm: watch runs npm run webview:dev as background.
## Invariants
Build task uses $tsc problem matcher; watch task has no problem matcher.