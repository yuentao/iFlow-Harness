## Responsibility
定义构建与 webview 开发任务。
## Coupled files
无直接耦合文件。
## Contract
npm: build 执行 npm run build；npm: watch 执行 npm run webview:dev。
## Invariants
build 使用 $tsc problemMatcher；watch 为后台任务。