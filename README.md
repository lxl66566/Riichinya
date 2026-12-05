# 麻将算点器 (mahjong-calculator)

立直麻将（日麻）算点器：查询役种、符数与和了点数，并离线记录整场对局。纯静态站点，无后端、运行时不请求外部资源，所有数据保存在浏览器 localStorage 中。

## 功能

- 役种 / 符数 / 点数查询
- 离线对局记分（起家、庄家、本场、供托）
- 数据导入导出（JSON），方便备份与迁移

## 开发

```sh
pnpm install
pnpm dev
```

开发服务器地址为 http://localhost:3000/mahjong-calculator/ ，`base` 配置在 `vite.config.ts`。

| 命令               | 说明                                          |
| ------------------ | --------------------------------------------- |
| `pnpm dev`         | 启动开发服务器                                |
| `pnpm build`       | 构建静态站点到 `dist/`                        |
| `pnpm serve`       | 预览构建结果                                  |
| `pnpm fmt`         | 格式化（oxfmt）                               |
| `pnpm lint`        | oxlint + ESLint                               |
| `pnpm check`       | 类型检查（tsc）                               |
| `pnpm test`        | 单元测试（Vitest）                            |
| `pnpm verify`      | fmt:check + lint + check + 单元测试，不含 e2e |
| `pnpm test:e2e`    | Playwright 端到端测试（自动启动开发服务器）   |
| `pnpm test:e2e:ui` | Playwright UI 模式                            |

`pnpm verify` 保持快速反馈，不运行 e2e；e2e 位于 `e2e/`，配置见 `playwright.config.ts`，使用 4317 端口与单独的 chromium 项目。

`@playwright/test` 固定在与本机已安装浏览器匹配的版本（chromium 1254），升级前先确认 `node_modules/playwright-core/browsers.json` 与本机 `ms-playwright` 目录一致，或执行 `pnpm exec playwright install chromium` 安装对应版本。

## 部署

推送到 `main` 会触发 `.github/workflows/build.yml`：`build` 任务运行格式检查、lint、类型检查、单元测试与构建并上传 Pages artifact；`e2e` 任务安装 Chromium 后运行 `pnpm test:e2e`；`deploy` 任务把 `dist/` 发布到 GitHub Pages。

站点部署在项目页 `/mahjong-calculator/`，路由使用 URL hash，因此不需要服务端重写规则。

## 许可

MIT（占位，`LICENSE` 文件待添加）。
