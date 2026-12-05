# 项目要求

- 调试 Playwright e2e 时不要设置 `CI`：CI 模式会切到 github/html reporter 并禁止 `test.only`，终端没有逐条进度；重试已改为 `PW_RETRIES` 显式开启（默认 0）。迭代用 `CI='' pnpm test:e2e <spec> -g <用例> --reporter=list --max-failures=1`，先跑单个用例再跑整套；e2e 会自动构建并 preview 构建产物，过期选择器造成的等待是最常见的“卡住”原因。
- 长任务不要用 `| Select-Object -Last` 收尾：它要等进程结束才输出，配合上面的 retries 会完全看不到进度。需要尾部输出时先 `Tee-Object` 写临时文件，跑完再读，或直接只看首行。
- uno utilities 在 components.css 之前加载，同优先级压不过 `.ui-button` 等基础规则（如 `display`）；需要覆盖基础类的修饰类（`ui-button--desktop-only`、`calc-tile--*`）写在 components.css，且必须位于基础规则之后（同优先级靠源顺序取胜）。
- SolidJS `For` 的 item body 每项只执行一次且在 untrack 内：以普通语句读取 signal（如 `locale()`）不建立依赖，切语言后不重渲染；读取要放进 JSX 表达式（编译为 `_$insert(el, () => ...)`，受追踪）或包成 getter 再在 JSX 里调用。
- e2e 按默认 zh 文案逐字断言：硬编码中文迁入 Messages 契约时 zh 必须原样搬运；改动任何用户可见中文后要 `rg` 整个 e2e/ 同步断言（mobile、theme 等 spec 也持有这些字面量，别只跑看上去相关的套件）。
