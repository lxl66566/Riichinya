# 项目要求

- 调试 Playwright e2e 时不要设置 `CI`：CI 模式会切到 github/html reporter 并禁止 `test.only`，终端没有逐条进度；重试已改为 `PW_RETRIES` 显式开启（默认 0）。迭代用 `CI='' pnpm test:e2e <spec> -g <用例> --reporter=list --max-failures=1`，先跑单个用例再跑整套；e2e 会自动构建并 preview 构建产物，过期选择器造成的等待是最常见的“卡住”原因。
- 长任务不要用 `| Select-Object -Last` 收尾：它要等进程结束才输出，配合上面的 retries 会完全看不到进度。需要尾部输出时先 `Tee-Object` 写临时文件，跑完再读，或直接只看首行。
