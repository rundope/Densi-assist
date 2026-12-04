# Densi-assist

[한국어](README.md) · [English](README.en.md) · **简体中文**

### 👉 [立即使用：https://rundope.github.io/Densi-assist/](https://rundope.github.io/Densi-assist/)

一款基于网页的光密度分析（densitometry）工具，用于对凝胶和蛋白质印迹（Western blot）图像中的条带灰度进行定量。
**所有处理都在浏览器内完成，图像不会上传到任何服务器。**

- **界面语言**：한국어 / English / 简体中文（右上角地球按钮）。
- **一个项目分析多张图像**：每张图像各有一个结果工作表，可一次性导出到 Excel。
- **自动检测泳道和条带**：也能找到相互紧贴的泳道和分子量标准泳道；绘制后可直接拖动调整。
- **倾斜条带**：可为每个条带设置倾斜，沿斜向条带积分。
- **基线**：Rolling ball（默认）、Top-hat、Rubber band、SNIP、移动中位数、手动（每个条带的起止点）。
- **整幅图像背景去除**：rolling ball / sliding paraboloid（与 ImageJ Subtract Background 相同的算法）。
- **类似 Excel 的结果表**：拖动选择单元格后按 Ctrl+C 复制，按列筛选和排序，单击行即可在左侧图像中突出显示该条带。界面显示到小数点后 3 位，复制和导出保留未四舍五入的完整数值。
- **可重复性**：所有设置都保存在项目文件（.densi）中，并记录在 Excel 导出的"设置"工作表里。
- 输入格式：TIFF（8/16/32-bit、多页）、PNG（含 16-bit）、JPG、BMP

## 免安装直接运行

双击文件夹中的 **`Densi-assist.html`**（或 `index.html`），即可在浏览器中直接运行。
整个程序都包含在这一个 HTML 文件中，只需通过邮件或共享文件夹传递此文件即可。
推荐使用 Chrome 或 Edge。

> `Densi-assist.html` 由 `npm run build` 生成。修改代码后需要重新构建。

## 使用步骤

```
添加图像 → ① 图像准备 → ② 泳道 → ③ 条带 → ④ 结果
```

| 步骤 | 操作内容 | 左侧面板 |
|---|---|---|
| ① 图像准备 | 并排对比原始图像和"校正后"图像，设置条带颜色、伽马、平滑和背景去除 | 1 条带颜色 · 2 图像校正 · 3 背景去除 |
| ② 泳道 | 绘制泳道 / 检测泳道 (Auto)。拖动泳道可移动，拖动边框可调整大小 | 泳道（宽度、样品名称） |
| ③ 条带 | 绘制条带 / 检测条带 (Auto)。在图像上上下拖动，或在下方曲线图中左右拖动。用两端圆点调整倾斜 | 1 背景去除 · 2 基线 · 3 条带（复制表格） |
| ④ 结果 | 查看各图像的工作表，筛选和排序，保存 Excel 或 CSV | — |

详细用法请参阅**用户手册**：[简体中文](docs/USER_MANUAL.zh-CN.md) · [한국어](docs/USER_MANUAL.ko.md) · [English](docs/USER_MANUAL.en.md) · [日本語](docs/USER_MANUAL.ja.md)
（中文版和英文版手册使用对应语言的界面文字；日文版手册引用韩语界面文字并附翻译。）

## 开发

推荐 Node.js 22 或以上（最低 20.19）。

```bash
npm ci
```

```bash
npm run dev
```

在浏览器中打开终端显示的地址（默认 http://localhost:5173）。
（以文件方式双击 `index.html` 时，会自动跳转到独立运行版 `Densi-assist.html`，而不是开发服务器。）

| 命令 | 内容 |
|---|---|
| `npm run dev` | 开发服务器 |
| `npm test` | 测试（Vitest），包含翻译检查 |
| `npm run typecheck` | 类型检查 |
| `npm run build` | 发布用构建 → `dist/`，以及独立运行版 `Densi-assist.html` |
| `npm run build:standalone` | 仅重新生成独立运行版 |
| `npm run preview` | 预览构建结果 |
| `npm run check` | 一次完成类型检查 + 测试 + 构建 |

首次打开时，可通过"用演示项目体验"查看包含 3 张合成凝胶图像的示例。

### 添加或修改界面文字

界面文字以韩语写在 `tr('…')` 中。韩语原文就是英文（`src/i18n/en.ts`）和中文（`src/i18n/zh.ts`）词典的键。
新增文字时请同时添加到两个词典；如果缺少翻译或在 `tr()` 之外留有韩语文字，`tests/i18n.test.ts` 会失败。

## 使用方式

### 方式 1. 直接打开网址（推荐）

**[https://rundope.github.io/Densi-assist/](https://rundope.github.io/Densi-assist/)** — 网址区分大小写。推送到 `main` 后会自动更新。

### 方式 2. 下载一个文件运行（可离线使用）

1. 在仓库首页单击 **[`Densi-assist.html`](Densi-assist.html)**
2. 单击文件页面右上角的**下载图标（Download raw file）**（直接在页面中打开只会显示源代码文字，请务必下载）
3. **双击**下载的文件 → 在 Chrome 或 Edge 中打开应用
4. 拖入图像，或从"用演示项目体验"开始

发布新版本后，用同样方法重新下载即可。无需联网即可运行，图像不会离开您的电脑。

## 部署

构建结果是无需服务器程序的静态文件，复制到网站服务器的任意子路径即可。
关于上传 GitHub、嵌入网站（含 iframe）和 GitHub Pages，请参阅 **[部署指南](docs/DEPLOY.md)**（韩语）。

## 文件夹结构

```
src/
  core/         定量算法（与 React 无关，测试对象）
    io/           图像解码（TIFF、PNG、JPG）、SHA-256
    image/        灰度转换·旋转·极性、2D 背景去除
    baseline/     基线算法
    lanes.ts      泳道自动检测
    bands.ts      条带检测与面积
    profile.ts    泳道轮廓（含倾斜）
    results.ts    按样品汇总
  engine/       Web Worker 图像处理、缓存、结果计算
  state/        状态管理（zustand）、保存·加载、操作
  i18n/         界面语言（en.ts 英文、zh.ts 中文词典；键为韩语原文）
  ui/           界面（analyze：分析，results：结果）
tests/          测试和测试用图像
docs/           手册、部署指南、设计、前期调研
scripts/        构建辅助（生成开源许可证声明文件）
.github/        CI（检查·构建）、GitHub Pages 部署
```

## 文档

| 文档 | 内容 |
|---|---|
| [docs/USER_MANUAL.zh-CN.md](docs/USER_MANUAL.zh-CN.md) | 用户手册 — 另有 [한국어](docs/USER_MANUAL.ko.md)、[English](docs/USER_MANUAL.en.md)、[日本語](docs/USER_MANUAL.ja.md) |
| [docs/DEPLOY.md](docs/DEPLOY.md) | 上传 GitHub 与嵌入网站（韩语） |
| [docs/DESIGN.md](docs/DESIGN.md) | 设计、实现结构、验证结果（韩语） |
| [docs/RESEARCH.md](docs/RESEARCH.md) | ImageJ、商业软件和基线算法调研（韩语） |

## 许可证

Copyright © 2026 Spoonbills. All rights reserved. 本软件不是开源软件。完整条款请参阅 [LICENSE](LICENSE)（英文）。

- 可以通过网址或 `Densi-assist.html` 分析自己的图像，包括科研和商业工作。
- 可以将未经修改的 `Densi-assist.html` 免费转交给他人使用。
- 复制、修改、再分发源代码或构建结果，或将其放到其他网站上，需要获得版权所有者的许可。
- 应用中所含开源库的许可证原文见 [THIRD_PARTY_LICENSES.txt](THIRD_PARTY_LICENSES.txt)，每次构建时自动重新生成。
