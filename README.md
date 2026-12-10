# Marker Time

一个 Logseq（DB 版）插件，集合了几个日常记笔记用的小功能：

- 把 `@done(2026-12-10 14:54)` 这类时间标记转换成标签和时间属性
- 把 `@名字` 转换成指向该人页面的链接
- 给带 `#drop` 标签的块及其子块加删除线
- 只读锁：防止误点进入编辑
- 修复 Logseq 页面引用悬停预览自动关闭的问题（2.0.2–2.0.4 均存在）

## 功能

### 时间标记转换

块里写入下面任意一种标记，**离开编辑状态后**会自动转换：

| 写法 | 转换结果 |
|---|---|
| `@done(2026-12-10 14:54)` | 标签 `#done` + 属性 `done-time` = `2026-12-10 14:54` |
| `@date(...)` | `#date` + `date-time` |
| `@confirm(...)` | `#confirm` + `confirm-time` |
| `@update(...)` | `#update` + `update-time` |
| `@revert(...)` | `#revert` + `revert-time` |
| `@drop(...)` | `#drop` + `drop-time` |

- 一个块里可以有多个标记，会一并转换。
- 行内代码（`` `@done(...)` ``）里的标记不会转换，含代码块（```）的块整块跳过。
- **插件不会自动创建标签和属性。** 图谱里必须事先有对应的标签（如 `#done`）和属性（如 `done-time`），缺少时块保持原样，并弹出提示说明缺了什么。

### @提及链接

`@Dave` 或 `@小明` 在离开编辑状态后变成 `[@Dave]([[Dave]])`，即链接到同名页面。

不会转换的情况：邮箱（`me@example.com`）、URL、行内代码、已有的链接和页面引用，以及上面的时间标记。

### #drop 删除线

带 `#drop` 标签的块，以及**渲染在它里面**的所有块，正文显示删除线，图片、视频等显示为灰度。

判断依据是块当前显示在哪里，而不是它在数据里的父块：

| 场景 | 效果 |
|---|---|
| `#drop` 块本身及其各层子块，在原位置显示 | 删除线 |
| 上述子块被嵌入或引用到别处显示 | 别处无删除线 |
| 任意块或 `((块引用))` 嵌入在 `#drop` 块里面 | 删除线 |
| 放大（zoom in）进入 `#drop` 块的某个子块 | 无删除线 |
| 正在编辑的块 | 原样显示 |

属性区不加删除线。这个功能只改变显示效果，不修改任何数据。

### 只读锁

给块或页面设置属性 `readonly` 为 `true`，它和它下面的所有块都变为只读：

- 点击只读块不会进入编辑，可以直接拖选、复制文字。
- 要编辑时，选中或把鼠标悬停在块上按 **⌥ Enter**（Windows / Linux 上是 **Alt+Enter**），或点击右上角的 🔒。
- 下层块设置 `readonly: false` 可以给自己和它下面的块解锁。

这只是防误操作，不是权限保护。

### 悬停预览修复

Logseq 2.0.2 到 2.0.4 中（2026-12-10 在 2.0.4 上实测确认），鼠标停在页面引用上不动时，悬停预览约 0.3 秒后就会关闭。插件会让预览保持打开。等 Logseq 修复后可以去掉这个功能（`src/features/preview-fix.ts`）。

### 界面语言

插件弹出的提示会跟随 Logseq 的语言设置（「设置 → 通用 → 语言」）：

| Logseq 语言 | 提示语言 |
|---|---|
| 简体中文、繁體中文 | 简体中文 |
| 日本語 | 日语 |
| 其他 | 英语 |

切换 Logseq 语言后，下一条提示就会使用新语言，不需要重载插件。开发者工具 Console 中的日志始终是英文。

## 安装

1. 构建插件（见下文「开发」）。
2. 在 Logseq 中打开「设置 → 高级」，开启「开发者模式」。
3. 打开「插件」页面，点击「加载未打包插件」，选择**本项目的根目录**。

Logseq 根据 `package.json` 的 `main` 字段加载 `dist/index.html`，所以必须先构建。

## 开发

### 环境

- Node.js 20 或更高版本
- pnpm

```bash
pnpm install
```

### 常用命令

| 命令 | 作用 |
|---|---|
| `pnpm dev` | 监听源码变化并自动重新构建（不压缩、带 sourcemap） |
| `pnpm build` | 类型检查后构建正式版本到 `dist/` |
| `pnpm typecheck` | 只做类型检查 |
| `pnpm test` | 运行单元测试 |
| `pnpm release` | 构建并打包成 `release/logseq-marker-time-<版本号>.zip` |

修改代码时运行 `pnpm dev`，每次保存后在 Logseq 的插件页面重新加载本插件即可看到效果。

调试时打开 Logseq 的开发者工具（⌥⌘I），各功能的日志前缀分别是 `[marker-time]`、`[readonly]`、`[drop]`、`[preview-fix]`。

### 目录结构

```
├── index.html              # 入口页面，Vite 从这里开始构建
├── src/
│   ├── main.ts             # 插件入口：依次启动各功能，一个失败不影响其他
│   ├── i18n/
│   │   ├── index.ts        # 读取 Logseq 语言、选择对应翻译
│   │   ├── en.ts           # 英语（基准：决定所有提示的 key 和参数）
│   │   ├── zh-CN.ts        # 简体中文
│   │   └── ja.ts           # 日语
│   ├── lib/
│   │   └── host.ts         # 公用工具：访问 Logseq 主窗口、错误信息格式化
│   └── features/
│       ├── convert.ts      # 离开编辑后执行转换（提及 + 时间标记）
│       ├── marker.ts       # 时间标记的识别与提取（纯函数）
│       ├── mention.ts      # @提及的识别与链接（纯函数）
│       ├── drop.ts         # #drop 删除线
│       ├── readonly.ts     # 只读锁
│       └── preview-fix.ts  # 悬停预览修复
├── test/                   # 单元测试（Vitest）
├── scripts/
│   └── pack.mjs            # 打包 zip
└── dist/                   # 构建产物（不提交到 git）
```

插件运行在 iframe 中。只读锁、删除线、悬停预览修复这几个功能需要直接操作 Logseq 主窗口的 DOM，它们通过 `src/lib/host.ts` 中的 `getHost()` 取得主窗口。

### 新增或修改提示文字

所有弹出提示都定义在 `src/i18n/` 中，代码里通过 `(await messages()).xxx` 取得当前语言的文字，不要直接写死字符串。

1. 在 `src/i18n/en.ts` 中添加新的 key。带参数的提示写成函数，例如 ``graphSwitched: (name: string) => `...` ``。
2. 在 `zh-CN.ts` 和 `ja.ts` 中加上对应翻译。漏掉任何一种语言、或参数对不上，`pnpm build` 都会报类型错误。
3. 在 `test/i18n.test.ts` 的「renders every message」测试里加上这条提示。

新增一种语言：仿照 `ja.ts` 新建文件（类型标注为 `Messages`），然后在 `src/i18n/index.ts` 的 `Locale`、`LOCALES` 和 `pickLocale()` 中登记。

### 新增一种时间标记

在 `src/features/marker.ts` 的 `MARKERS` 中加上名称，然后在图谱里建好同名标签和 `<名称>-time` 属性即可。

## 发布

目前只供自己使用，不发布到 Logseq 插件市场。

1. 修改 `package.json` 中的 `version`。
2. 运行 `pnpm release`。
3. 得到的 zip 解压后，按「安装」一节的方法加载解压出来的目录。
