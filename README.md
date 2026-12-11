# Marker Time

一个 Logseq（DB 版）插件：把 `@done(2026-12-11 11:49)` 这类时间标记，转换成标签和日期时间属性。

> **正在重做。** 插件按新的数据模型重写，标签和属性改放在插件自己的命名空间里。目前只有骨架：插件能启动，还没有任何功能。
> 设计和进度见 [`MEMORY.md`](MEMORY.md)。

## 计划中的功能

- **标记转换**：块里的 `@done(2026-12-11 11:49)` 在离开编辑状态时，转换成 `#done` 标签，加上 `done-time` 属性（日期时间类型）。支持 `done`、`date`、`confirm`、`update`、`revert`、`drop` 六种标记。
- **设置对话框**：按图谱分别打开或关闭每种标记。打开时，插件会检查并创建所需的标签和属性。

## 安装

1. 构建插件（见下文「开发」）。
2. 在 Logseq 中打开「设置 → 高级」，开启「开发者模式」。
3. 打开「插件」页面，点击「加载未打包插件」，选择**本项目的根目录**。

Logseq 根据 `package.json` 的 `main` 字段加载 `dist/index.html`，所以必须先构建。

插件 ID 是 `b0509291-1519-4e1c-92cf-b0a8a4e79b4c`（`package.json` 的 `logseq.id`）。标签和属性的内部名字都由它决定，**不要修改**。旧版插件的 ID 是 `marker-time`，要先卸载旧版，再加载新版。

## 开发

### 环境

- Node.js 26：项目根目录的 `.node-version` 指定了版本，`fnm` 进入目录时会自动切换。
- pnpm：由 corepack 管理，版本固定在 `package.json` 的 `packageManager` 字段里。从 Node 25 起 Node 不再自带 corepack，需要先运行 `npm install -g corepack`，再运行 `corepack enable`。

```bash
pnpm install
```

### 常用命令

| 命令 | 作用 |
|---|---|
| `pnpm dev` | 监听源码变化并自动重新构建（不压缩、带 sourcemap） |
| `pnpm build` | 类型检查后构建正式版本到 `dist/` |
| `pnpm typecheck` | 只做类型检查 |
| `pnpm lint` | ESLint 检查，包括 Prettier 格式和 import 顺序 |
| `pnpm lint:fix` | 自动修复能修复的 lint 问题 |
| `pnpm test` | 运行单元测试（Vitest） |
| `pnpm check` | 依次运行类型检查、lint、测试 |
| `pnpm release` | 构建并打包成 `release/logseq-marker-time-<版本号>.zip` |

修改代码时运行 `pnpm dev`，每次保存后在 Logseq 的插件页面重新加载本插件即可看到效果。调试时打开 Logseq 的开发者工具（⌥⌘I），插件日志的前缀是 `[marker-time]`。

### 代码规范

- TypeScript 严格模式，ESLint 用 typescript-eslint 的 `strictTypeChecked` 和 `stylisticTypeChecked` 规则集。
- 格式由 Prettier 决定（配置在 `.prettierrc`），通过 ESLint 插件检查。
- import 的写法和顺序由 ESLint 检查：类型导入单独写成 `import type`，排在最前；各组之间空一行。`pnpm lint:fix` 会自动整理。
- 逻辑尽量写成纯函数，用单元测试覆盖；调用 Logseq API 的部分放在一层薄薄的接口后面。

### 目录结构

```
├── index.html              # 入口页面，Vite 从这里开始构建
├── src/
│   ├── main.ts             # 插件入口
│   ├── i18n/
│   │   ├── index.ts        # 根据 Logseq 的语言代码选择翻译（纯函数）
│   │   ├── en.ts           # 英语（基准：决定所有提示的 key 和参数）
│   │   ├── zh-CN.ts        # 简体中文
│   │   └── ja.ts           # 日语
│   └── lib/
│       └── error.ts        # 错误信息格式化
├── test/                   # 单元测试
├── scripts/
│   └── pack.ts             # 打包 zip（由 Node 直接运行 TypeScript）
└── dist/                   # 构建产物（不提交到 git）
```

### 界面语言

插件的文字跟随 Logseq 的语言设置（「设置 → 通用 → 语言」）：简体中文和繁體中文显示简体中文，日本語显示日语，其他语言显示英语。每次显示文字前都会重新读取设置，切换语言后不需要重载插件。开发者工具 Console 中的日志始终是英文。

新增或修改文字：

1. 在 `src/i18n/en.ts` 中添加 key。带参数的写成函数，例如 ``startFailed: (error: string) => `...` ``。
2. 在 `zh-CN.ts` 和 `ja.ts` 中加上翻译。漏掉任何一种语言、或参数对不上，类型检查都会报错。
3. 在 `test/i18n.test.ts` 里加上这条文字。

## 发布

目前只供自己使用，不发布到 Logseq 插件市场。

1. 修改 `package.json` 中的 `version`。
2. 运行 `pnpm release`。
3. 把得到的 zip 解压，按「安装」一节的方法加载解压出来的目录。
