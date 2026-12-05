# 第三方组件与许可

本项目自身以 MIT 许可发布。下面列出进入构建产物或测试数据的第三方组件。

## 计分内核 riichi-score

- 版本：`^3.0.0`，运行时依赖，随构建产物一起分发。
- 用途：手牌分解、役种判定、符计算与基本点。番数聚合、满贯上限、支付、本场、供托与三麻差异由 `src/core/scoring.ts` 在其结果之上实现。
- 许可：MIT
- 版权：Copyright (c) 2026 Cameron Webley
- 仓库：https://github.com/cwebley/kotenho

```text
MIT License

Copyright (c) 2026 Cameron Webley

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 测试数据 @kobalab/majiang-core

- 用途：只用于生成回归测试数据。它不在 `dependencies` 与 `devDependencies` 中，也不进入构建产物。
- 许可：MIT
- 版权：Copyright (c) 2021 Satoshi Kobayashi
- 仓库：https://github.com/kobalab/majiang-core
- 固定提交：`7e964296dd8eb5ff5a32f8182acdc6a0c2a81cbb`

`src/core/__fixtures__/kobalab-oracle.json` 的每一条期望值都来自上游 `test/data/hule.json`（MIT），由 `scripts/fetch-kobalab-oracle.mjs` 抽样并转写为本项目的 `HandInput` 记谱。该文件记录了上游仓库地址与抽样时的提交号，`src/core/scoring.oracle.test.ts` 用它校验本项目的计分结果。

许可证原文与上面 riichi-score 的正文相同，版权行为 `Copyright (c) 2021 Satoshi Kobayashi`。

## 麻将牌面 riichi-mahjong-tiles

- 用途：`src/assets/tiles/` 下的 37 张 SVG 牌面，构建产物随站点分发。取名与压缩由 `scripts/fetch-tiles.mjs` 完成。
- 许可：CC0 1.0（公共领域奉献）
- 作者：FluffyStuff
- 仓库：https://github.com/FluffyStuff/riichi-mahjong-tiles
- 固定提交：`26e127ba2117f45cdce5ea0225748cc0cfad3169`

CC0 1.0 全文：https://creativecommons.org/publicdomain/zero/1.0/

## 其他素材

- `src/assets/favicon.ico` 来自项目模板，没有标注第三方来源。
- 字体只使用系统字体栈，没有打包字体文件。
- 图标与背景由 CSS 绘制，没有引入图片或图标库。
