# Marker Time

一个 Logseq（DB 版）插件：把 `@done(2026-12-11 11:49)` 这类时间标记，转换成标签和日期时间属性。

> **正在重做。** 插件按新的数据模型重写，标签和属性改放在插件自己的命名空间里。目前有设置对话框和标记转换两个功能，旧版的其他功能以后再加回来。
> 设计和进度见 [`MEMORY.md`](MEMORY.md)。

## 功能

### 设置对话框

点工具栏上的时钟图标，或在命令面板里运行「Marker Time：设置」，打开设置对话框。

- 六种标记 `done`、`date`、`confirm`、`update`、`revert`、`drop` 各有一个开关；「全部标记」一次打开或关闭全部，部分打开时显示为半选。
- 开关状态保存在图谱里（每个标记标签上隐藏的 `marker-enabled` 属性），所以每个图谱各自设置。
- **打开**一个标记时，插件检查它的标签（如 `#done`）和属性（如 `done-time`）：
  - 缺少的自动创建：`done-time` 是日期时间类型、单值、默认隐藏，并且是 `#done` 唯一的标签属性。
  - 设置被改过的自动改回来，用提示告诉你改了什么。
  - 图谱里已有同名的页面、标签或属性（不是本插件建的）时不会打开，在这一行用红字说明原因；点「查看」跳到那个同名的东西，改名或删除后再打开。
- **关闭**一个标记只关掉开关，不删除任何东西。

### 标记转换

在块里写 `@done(2026-12-11 11:49)`，**离开编辑状态时**（按 Esc、点到别处、切到别的块）自动转换：

| 写法 | 转换结果 |
|---|---|
| `修好了 @done(2026-12-11 11:49)` | 文字变成 `修好了`，块加上 `#done`，`done-time` = 2026-12-11 11:49 |
| `@date(2026-12-11)` | `#date`，`date-time` = 2026-12-11 00:00 |
| `@confirm(…)`、`@update(…)`、`@revert(…)`、`@drop(…)` | 同理 |

- 时间可以写成 `2026-12-11 11:49`、`2026-12-11`（当天 00:00）或 `2026-12-11T11:49:05`，按本机时区解释。
- 只转换在设置里**打开**的标记；关着的保持原样，不提示。
- 块上已经有 `#done` 时，再写的 `@done(…)` 不转换，保留原文并提示。同一块里有两个 `@done(…)` 时，转换前一个。
- 时间写错（例如 `2026-13-45`）的不转换，保留原文并提示。
- 行内代码和代码块里的标记不转换。
- 转换前会检查标记的标签和属性：设置被改过的自动改回来；改不回来、缺了或者出现了同名的东西时，不转换，**自动关掉这个标记**并说明原因，到设置里处理后重新打开即可。
- 先加标签和时间，最后才删掉标记文字，中途出错不会丢内容。
- 块里的其他引用保持原样：写回的文字就是编辑框里的文字去掉标记，和 Logseq 自己保存时一样。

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
│   ├── main.ts             # 插件入口：注册工具栏按钮和命令
│   ├── model/              # 纯逻辑，不调用 Logseq API
│   │   ├── markers.ts      # 六种标记，以及标签和属性的名字、内部名字
│   │   ├── marker-text.ts  # 找出文字里的标记、解析时间、算出转换后的文字
│   │   ├── entity.ts       # 把查询结果整理成统一的实体
│   │   ├── plan.ts         # 打开一个标记要做什么：阻止的原因，或创建、修正的步骤
│   │   └── switches.ts     # 「全部标记」的状态
│   ├── logseq/             # 调用 Logseq API 的薄接口层
│   │   ├── graph.ts        # 读写图谱（测试时换成内存里的假图谱）
│   │   ├── editor-exit.ts  # 监听 Logseq 主窗口里编辑框失去焦点
│   │   └── locale.ts       # 读取 Logseq 的语言设置
│   ├── features/
│   │   ├── switch.ts       # 打开、关闭标记：反复「读取 → 计划 → 执行」直到没有要做的
│   │   ├── convert.ts      # 转换一个块：检查标记、加标签和时间、写回文字
│   │   └── on-exit.ts      # 何时转换：确认已离开编辑、内容已保存
│   ├── ui/
│   │   ├── settings-dialog.ts   # 设置对话框
│   │   ├── settings-dialog.css
│   │   └── describe.ts     # 把计划里的步骤和原因写成句子
│   ├── i18n/
│   │   ├── index.ts        # 根据 Logseq 的语言代码选择翻译（纯函数）
│   │   ├── en.ts           # 英语（基准：决定所有提示的 key 和参数）
│   │   ├── zh-CN.ts        # 简体中文
│   │   └── ja.ts           # 日语
│   └── lib/
│       └── error.ts        # 错误信息格式化
├── test/                   # 单元测试；fixtures.ts 里是模拟 Logseq 行为的假图谱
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
