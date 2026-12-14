# 工作记忆：Marker Time 插件

> 按 2026-12-11 讨论的最终结论整理，供以后的会话加载后继续工作。
> 以后凡是改变了这里内容的讨论或改动，都要同步更新本文件。
> 涉及代码的部分，以仓库里的实际代码为准。

## 0. 下次会话从这里开始（2026-12-14 更新）

**现在停在哪里**：**新插件已完成，12-14 版本号改为 `0.2.0`，分支 `feat/marker-conversion` 已按用户要求用 `--no-ff` 合并到 `main`**（合并时 `main` 是分支的祖先，没有冲突）。业务图谱 manka 上插件已在运行，但标记和只读锁的开关还没打开，由用户在设置里打开。旧版（`main` 上原来的）功能已全部移植。

**12-14 下午**：用户让我检查 README 和现有功能是否一致。功能各节都对得上；更新了开头（不再写「正在重做」，列出全部功能）、加了「要求」和「从旧版升级」两节、补了只读锁里「新建的块也是锁定的」、改了目录结构里 `main.ts` 的说明。顺便补上了 `test/i18n.test.ts` 里漏掉的只读锁提示（README 的开发规则要求每条提示都加进这个测试）。已提交（`16f7634`）。
- 加了英文和日文版 README（见第 3 节），`scripts/pack.ts` 把三份 README 都打进 zip，`package.json` 的描述改成概括全部功能。中文版里两处 Logseq 界面名字改成 Logseq 中文界面的实际译法（「手动载入插件」「已链接的引用」「设置 → 常规 → 语言」）。
- 12-14 收尾：版本号改为 `0.2.0`，合并到 `main`。剩下：用户在 manka 的设置里打开需要的标记和只读锁；`@提及`补全（新功能，有 3 点待定）。
- **12-14 `@提及`自动补全完成**（第 7 节），提交 `60d6d4c`，按用户要求用 `--no-ff` 合并到 `main`。版本号仍是 `0.2.0`（用户没说要改）。顺带改了 `@名字` 转换：新人的页面加 `#Person`，`@types/node` 这类包名不再转换（第 5.4 节）。
- 12-14 版本号改为 **`0.3.0`**（用户要求；0.2.0 之后加了 `@提及`补全和新的人名规则），合并到 `main`。
- 12-14 定了新的人名规则（第 5.4 节：大写字母、中文、日文开头；`@` 前面是行首、空白或中文标点），12-14 提交并合并到 `main`，分支已删。manka 里 9 个误转的旧链接已按用户决定清理完（第 7 节）。

**12-14 傍晚：manka 检查**（manka-2 已由用户改名为 **manka**，内部名 `logseq_db_manka`，目录 `~/logseq/graphs/manka`；另有目录 `manka-bak`，12-11 10:03 的，应该是原来的旧图谱；`manka-source`、`manka-imported`、`qqqq` 已不在了）。用户重启 Logseq 后切到 manka，我只读检查，结果见第 9 节「12-14 检查」。结论：图谱和插件都正常。

- 设计草图（画布，可以给用户看）：https://claude.ai/artifact/1XNdMJzmAZhhZDVBiiQ1B4 （源文件在会话临时目录，可能被清掉）。临时解锁的图标用户选了草图里的 A（蓝色的打开的锁），不是我推荐的 B（钥匙）。
- 讨论过程：12-11 第一轮确认了属性、设置开关、不要快捷键；12-14 用户给出三态和单击 / 双击的设计，又回答了两轮跟进，最后看草图选定图标。结论都已写进第 5.5 节。

**恢复步骤**
1. 读完本文件，尤其是第 0、3、5.5、6 节。
2. 确认仓库状态：分支 `feat/marker-conversion`，工作区干净，最后一个提交是本文件的更新（之前是 `5c133b0 Retry silently while Logseq's database is starting`）。用 `fnm exec --using=26 pnpm check` 确认全部通过（12-11 是 124 个测试，12-14 加上只读锁后是 148 个）。
3. 向用户复述现状，问下一步做什么。**不要自己替用户定。**
4. 之后的功能，先讨论方案、用户确认后再写；不确定的先在 `plugin-dev` 上实测。
5. 需要连 Logseq 时，请用户用 `open -a Logseq --args --remote-debugging-port=9222` 启动（要先完全退出），调试脚本按第 10 节重建。

**之后还要做的**（顺序由用户定）
- `@提及`输入时的自动补全（第 7 节，有 3 点待用户决定；评估过比只读锁更复杂）
- 用户安排「所有功能做完后统一处理」的：~~manka 重建后的界面检查~~（12-14 已查）、~~版本号改成 `0.2.0`~~、~~合并分支到 `main`~~（12-14 用户让我合并的）、在 manka 上打开需要的标记和只读锁（用户自己做）

## 1. 项目概况

- 一个 Logseq **DB 版**插件（Logseq 2.0.4），目录 `~/logseq-marker-time`，TypeScript，pnpm。
- 按新的数据模型重做的插件（见第 5、6 节）在分支 `feat/marker-conversion` 上完成，**12-14 以 `0.2.0` 合并到 `main`**。
- 新插件已有：设置对话框（标记开关、只读锁开关）、标记转换、`@Name` 转链接、`#drop` 删除线、只读锁、悬停预览修复、提示信息国际化（en / zh-CN / ja）。
- 12-14 加了 `@提及`输入时的自动补全（旧版没有的新功能）。
- 旧插件（插件 ID `marker-time`，已由用户在 Logseq 里卸载）是合并前 `main` 的最后一个提交 `e2f507e`，旧代码可以用 `git show e2f507e:src/features/<文件>` 查看。
- 图谱：
  - **`logseq_db_manka`**：业务图谱，12-11 按新规则重建（当时叫 manka-2，12-14 用户改名为 manka，见第 9 节）。新插件已在上面运行，但 6 个标记和只读锁的开关都还没打开。
  - **`logseq_db_plugin-dev`**：开发用的测试图谱，可以随意改动。
  - `manka-bak`：目录名，应该是原来的旧业务图谱（旧命名空间的数据），只读，不再改动。
  - `manka-imported`、`manka-source`、`qqqq`：可以删除，由用户操作。

## 2. 开发环境

- Node 用 `fnm` 管理，装有 20.17、25.8.2、**26.15.0（默认，开发用这个）**。在脚本里可以用 `fnm exec --using=26 node …`。
- pnpm 用 `corepack` 管理，用最新版（12-11 是 12.29.0），版本固定在 `package.json` 的 `packageManager` 里。
  - 从 Node 25 起，Node 不再附带 corepack。12-11 用户已给 Node 26 装好 corepack（0.37.0，`npm install -g corepack` + `corepack enable`）。
- 依赖用最新版本；如果遇到 Node 26 装不上的，先告诉用户，由用户决定。12-11 确定的版本：
  - TypeScript **6.0.3**：最新的 TypeScript 7 不被 typescript-eslint 支持，用户选了 6
  - Vitest **5.1.2**：要求 Node `^22.12 || ^24 || >=26`，所以不支持 Node 25
  - `@logseq/libs` **0.3.6**：npm 上标 `latest` 的是很旧的 0.0.17，要用标 `next` 的版本
  - ESLint 10 + typescript-eslint（`strictTypeChecked` + `stylisticTypeChecked`），Prettier 以插件形式接入 ESLint（`eslint-plugin-prettier/recommended`）。配置文件是 `eslint.config.ts`，ESLint 加载 TypeScript 配置需要 `jiti`。
  - Vite 8，`@types/node` 26。打包脚本 `scripts/pack.ts` 由 Node 26 直接运行（用户同意保留这个脚本）。
- **import 的写法规则**由用户指定，抄自用户另一个项目的 `eslint.config.js`（12-11 原样复制在这里，防止原文件以后改动）。需要 `eslint-plugin-import-x` 和 `eslint-plugin-perfectionist`：
  ```js
  {
    plugins: { 'import-x': importX, perfectionist },
    rules: {
      // 把内联的 `import { type A, b }` 拆成独立的 `import type { A }`，
      // 保证 type 导入永远不和值导入混在同一条语句里。
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'separate-type-imports', disallowTypeAnnotations: true },
      ],
      // 禁止 `import { a, type B }` 这种行内 type，统一提升成 `import type { B }`。
      'import-x/consistent-type-specifier-style': ['error', 'prefer-top-level'],

      'perfectionist/sort-imports': [
        'error',
        {
          type: 'alphabetical',
          order: 'asc',
          ignoreCase: true,
          // 组与组之间空一行，组内不空行。Prettier 会保留这些空行。
          newlinesBetween: 1,
          newlinesInside: 0,
          // 允许把 side-effect 导入移动到第一组；关掉它们就会原地不动。
          sortSideEffects: true,
          // 全局路径别名：@/ ~/ #  以及 tsconfig.json paths 里声明的别名。
          internalPattern: ['^@/.+', '^~/.+', '^#.+'],
          tsconfig: { rootDir: '.' },
          groups: [
            // ── 1. 所有 type 导入（永远排在最前，且不与值导入混合）──
            ['type-builtin', 'type-external'], // 第三方包（含 node: 内置模块）
            ['type-tsconfig-path', 'type-internal'], // @ / ~ / # 等全局别名
            'type-parent', // ../
            ['type-sibling', 'type-index'], // ./
            'type-import', // 兜底：任何没落进上面四组的 type 导入

            // ── 2. 值导入 ──
            ['side-effect', 'side-effect-style'], // 只有 import、不导入任何变量
            ['value-builtin', 'value-external'], // 第三方包（含 node: 内置模块）
            ['value-tsconfig-path', 'value-internal'], // @ / ~ / # 等全局别名
            'value-parent', // ../
            ['value-sibling', 'value-index'], // ./

            'ts-equals-import',
            'unknown',
          ],
        },
      ],
    },
  },
  ```
- Prettier 配置由用户给出（`.prettierrc`，YAML）：
  ```yaml
  tabWidth: 2
  endOfLine: lf
  useTabs: false
  printWidth: 120
  singleQuote: true
  overrides:
    - files: '*.less'
      options:
        singleQuote: false
  ```

## 3. 用户的工作习惯和偏好

- **Git**
  - 改动先建分支再提交；功能分支用 `feat/` 前缀。
  - 合并时**生成合并提交（`--no-ff`），不用快进**（仓库已设置 `git config merge.ff false`）。合并由用户手工做。
  - 合并、删分支都要等用户确认后再做。
  - 提交信息用英文，结尾加 `Co-Authored-By` 行。
- **做之前先讨论**：较大的需求，先给方案，用户确认后再动手。方案用大纲形式，条理清楚，不要啰嗦。
- **开发中有疑问就停下来**，等用户确认后再继续。界面要先给用户看草图再写。
- **不确定的地方先实测**：在测试图谱里做出实际效果，再做决定。
- **代码质量**：TypeScript；逻辑尽量写成幂等的纯函数，用测试覆盖；调用 Logseq API 的部分放在一层薄薄的接口后面。
- **数据要整洁**：内部名字不要随机后缀。
- **README**：三种语言。默认的 `README.md` 是英文，另有 `README.zh-CN.md`、`README.ja.md`，开头互相链接（12-14 用户定）。英文和日文版**不是照中文翻译**，而是按母语者的习惯写；Logseq 界面上的名字用 Logseq 自己的译法（从 app.asar 的 `js/main.js` 里取，见第 10 节）。改功能时三份都要更新。
- **国际化**：用 TypeScript 字典（`en.ts` 是基准，`zh-CN.ts`、`ja.ts` 按类型对齐），每次显示文字前读取 Logseq 的语言设置；`zh-Hant` 回退到简体中文，其他语言回退到英语。所有界面文字（对话框、提示）都要三种语言。
- 本文件 `MEMORY.md` 提交到仓库里，供后续开发参考。
- **用户希望下次会话只靠加载本文件就能恢复上下文、接着做下去**（12-11）。所以收工前要把进度、待回答的问题和恢复步骤写进第 0 节，并提交。
- 用户用 Emacs（lsp-mode + flycheck）写代码，Emacs Server 在运行，可以用 `/Applications/Emacs.app/Contents/MacOS/bin/emacsclient -s server -e '…'` 查看缓冲区和 `*Messages*`。

## 4. 数据模型规则

- 6 个标记：`done`、`date`、`confirm`、`update`、`revert`、`drop`。每个标记有：
  - 一个标签，例如 `done`
  - 一个同名的 `xx-time` 属性，例如 `done-time`：
    - 类型是**日期时间（datetime）**，单值，存储为毫秒时间戳，**按本机当地时间解释**（不写死 +0900）
    - 默认隐藏（`Hide by default`，即 `:logseq.property/hide?`）
    - 是这个标签**唯一**的标签属性（Tag property）
- 有标签就应该有对应的时间。
- **标签和属性都在插件命名空间里**：
  - 插件 ID：**`b0509291-1519-4e1c-92cf-b0a8a4e79b4c`**，写死在 `package.json` 的 `logseq.id`，不做成配置。插件名称（title）仍是「Marker Time」，以后可以随便改。
  - 内部名字：`plugin.class.<插件ID>/done`、`plugin.property.<插件ID>/done-time`，没有随机后缀。
  - 选择理由：插件能自己修改（改类型、增删标签属性、开关隐藏）；datetime 值**不会**链接到日记页（用户明确不要这个功能）；不带后缀。
  - 这些标签和属性**必须由插件创建**：用户在界面里建的总带随机后缀，而且在用户命名空间里。
- 开关属性：`plugin.property.<插件ID>/marker-enabled`（12-11 用户决定不用 `enabled`：这个名字太常见，图谱里有同名的用户属性时会算冲突，6 个标记都打不开），复选框类型，默认隐藏，**写在每个标记标签本身上**（是标签自己的属性，不是标签属性）。12-11 实测可行：标签的标签属性仍然只有 `xx-time`；因为默认隐藏，标签页上看不到它。
- 其他用户标签和属性在用户命名空间（`user.class/…`、`user.property/…`），内部名字不带后缀。
- **不兼容旧图谱**：旧方案（用户命名空间的标记标签和属性）的数据不再使用。
- **不做的功能**：只输入 `#done` 而没有时间时，自动记录当前时间。（Logseq 的默认值只支持文本、数字、复选框，datetime 不能设默认值。）

## 5. 新插件设计（12-11 最终结论）

### 5.1 功能开关和设置对话框

- Logseq 自带的插件设置页放不了按钮和动态内容，所以**自己做对话框**。入口：工具栏图标，加上命令面板里的「Marker Time：设置」。
- 对话框列出 6 个标记，**每个一个开关**，都做成复选框的样子。
- 总开关不保存，由 6 个开关推算：全开、全关，或者部分打开（显示成半选的复选框）。点总开关就是「全部打开 / 全部关闭」；其中某项失败时，其他项照常处理。
- **没有初始化按钮**，插件设置里也不存任何东西。状态都在图谱里，所以按图谱分开。
- 打开对话框时，每一行显示标签上 `marker-enabled` 的值（标签不存在就是关闭），这时不做检查。
- **打开开关时**，检查并初始化这个标记：
  - 插件自己的标签和属性已经存在并且正确：直接把 `marker-enabled` 设为真。
  - 缺的就创建（标签、`xx-time` 属性、`marker-enabled` 属性）。
  - 存在但配置不对：先尝试**自动修正**，修正成功后用 **toast** 告诉用户改了什么（瞟一眼就行，不打扰）；修正失败就报错并停止，由用户自己改。
  - 已有同名的**普通页面**（不是标签）：报错，要求用户先把这个页面改名，否则不建标签。
  - **冲突**：标题相同（不区分大小写）、但不在本插件命名空间里的标签或属性（用户命名空间的、其他插件的，例如旧插件的 `plugin.property.marker-time/done-time`），报错，由用户自己删掉后再打开。界面上根本分不出它们。
  - 出错时开关保持关闭，在这一行用**红字**显示原因。**错误不保存**：关掉对话框再打开，只显示关闭状态，不再显示错误。
- **关闭开关时**：只把 `marker-enabled` 设为假，不删除任何东西。
- 「配置正确」的标准（也是自动修正的范围）：
  - 标签标题是 `done`，属性标题是 `done-time`
  - `done-time` 是 datetime、单值、默认隐藏
  - `done` 标签的标签属性**只有** `done-time`
  - `marker-enabled` 是复选框类型、默认隐藏

### 5.2 标记转换

- 例子：`@done(2026-12-11 11:49)` → 块加上 `#done` 标签，`done-time` 写入时间戳，删掉标记文字。
- **触发时机**：只在块**离开编辑状态（输入框失去焦点）**时做一次，其余时候不监听变更。做法（用户已同意）：
  - 在 Logseq 主窗口监听输入框的 `focusout`。输入框的 `id` 是 `edit-block-<块的uuid>`，从中得到是哪一块。
  - 先确认块真的离开了编辑：切换到别的应用时输入框也会失焦，但块仍在编辑，这种情况跳过。
  - 等 Logseq 把内容存进数据库（库里的内容和输入框最后的文字一致）后再读出来转换。
  - 不含标记的块直接跳过，不做任何写入。
  - **写回文字用编辑框里的文字**（12-11 用户确认）：失焦时记下编辑框里的文字（Logseq 正要保存的内容），等它存进数据库后，先加标签、写时间，再把「编辑框文字去掉已转换的标记」用 `updateBlock` 写回。这和 Logseq 自己保存时的引用解析方式完全一样（原因见第 8 节「编辑和保存」），不会产生垃圾标签。不能把数据库里的 `title` 原样写回。
  - 背景：实测 Logseq 在编辑中、停止输入约 1 秒后就会保存，离开编辑时再保存一次；插件 API 没有「保存前」的钩子，所以拦截保存这条路不可行。
- **转换前实时检查**这个标记：
  - 开关关着：静默保留原文。
  - 标签或属性找不到（开关却是打开的）：转换时不创建，按下一条「修不好」处理：关掉开关，用 toast 说明，用户到设置中重新打开时会自动补建。
  - 配置不对：先尝试自动修正，修正成功就继续转换；修不好就不转换，把这个标签的 `marker-enabled` 设为关闭，用 toast 告诉用户原因，由用户到设置中重新打开。
- **只认插件命名空间**里的标签和属性，不按标题查找；每次转换前重新读取，不用缓存。
- **重复的标记**：块上已经有 `#done`（包括同一块里前面的 `@done(…)` 刚转换出来的），再出现的 `@done(…)` 就算重复。重复的不转换、保留原文，用 toast 提示用户；其他能转换的照常转换并删掉标记文字。例如一块里有两个 `@done(…)`，靠前的转换，后面的保留。
- **时间格式**：`2026-12-11 11:49`、`2026-12-11`（按 00:00）、`2026-12-11T11:49:05`，按本机当地时间解释。格式不对或日期不存在（例如 2 月 30 日）：不转换，提示。时间无效的那个不算「用掉」这个标记，后面有正确的同名标记时仍会转换。
- 行内代码和代码块里的标记不转换。
- **先加标签和属性，最后才删标记文字**：失败时不丢数据。
- 转换成功也弹 toast 提示。

### 5.3 `#drop` 删除线（12-11 完成，规则沿用旧版）

- 带插件 `#drop` 标签的块，以及**显示在它里面**的所有块（各层子块、嵌入），正文加删除线，图片、视频等显示为灰度。
- 按块在屏幕上显示在哪里判断（DOM 嵌套），不按数据里的父块：
  - `#drop` 块的子块被嵌入、引用到别处，或者放大（zoom in）进入子块时：不加删除线。
  - 任何块或 `((块引用))` 嵌入在 `#drop` 块里面：加删除线。
- 正在编辑的块原样显示；属性区不加删除线。只改显示，不改数据。
- **按内部名字** `plugin.class.<ID>/drop` 找标签，不按名字（`getTagsByName` 会混进同名的用户标签）。
- 删除线不看设置里 `drop` 的开关：开关只管转换，块上有 `#drop` 就显示删除线。（12-11 用户确认）

### 5.4 `@Name` 转链接（12-11 完成，用户确认按推荐）

- `@Dave` → `[@Dave]([[Dave]])`，在离开编辑时和标记转换一起处理：先转链接，再转标记，最后一次写回文字（同样用编辑框里的文字，见 5.2）。
- **不加开关**，一直生效（开关存不进图谱：`@Name` 没有对应的标签）。
- 页面不存在时，由 Logseq 新建这个页面，插件再给它加上 `#Person`（12-14 用户要求）；提示写「@Zed（新建页面，已加 #Person）」。已存在的页面不管有没有 `#Person` 都不动。`#Person` = 图谱里唯一一个标题为 `Person` 的标签（任何命名空间）；没有或不止一个时只建页面、不加标签，提示说明原因（警告色）。
- 识别规则照旧版：名字由字母、数字、`_`、`-` 组成（包括中文、日文）；不转换邮箱、网址里的 `@`、行内代码和代码块、已有的链接和页面引用、`@done(…)` 这类标记（名字后面紧跟 `(` 的都不算）。12-14 加：名字后面紧跟 `/` 的也不算（`@types/node` 这类包名）。
- **12-14 用户定的人名规则（取代上面「识别规则」里的前半段）**：
  - `@` 后面的**第一个字**必须是大写字母（任何文字的大写，如 É、Ö）、中文或日文（汉字、平假名、片假名）；之后是字母、数字、`_`、`-`。`@mini`、`@me`、`@002`、`@types` 都不是人名，保留原文不转换。
  - `@` 前面必须是**行首、空白（包括全角空格、Tab）或中文标点**（12-14 用户补充）。中文标点 = Unicode 标点（`\p{P}`）里落在 U+3000–303F（`、。「」『』【】《》〈〉〔〕〜` 等，日文也用）、U+FF00–FFEF（全角 `，！？：；（）` 等）、U+2010–2027（`‐ — ‘ ’ “ ” … •` 等）的字，再加 `·`，共 82 个。半角 ASCII 标点不算。所以「，@Jay」「（@Jay）」「「@苍老师」」会转换、会弹列表；「问@Jay」「(@Jay)」不会。补全列表和转换用同一条规则（已告诉用户）。
  - 补全：输入时不分大小写（`@ja` 也列出 Jay），选中后插入正确的 `@Jay`；不符合规则的名字不进候选列表。没选、直接离开编辑的 `@ja` 不转换。
  - 代码：`src/model/mention.ts` 的 `MENTION_RE`、`MENTION_START_RE`、`NAME_RE`。
  - 12-14 在 `plugin-dev` 上实测通过（181 个测试），三种语言的 README 已更新，提交后用 `--no-ff` 合并到 `main`，分支 `feat/mention-name-rule` 已删。
- 和 `@提及`补全的衔接（12-14 定）：补全只插入 `@Name `，转链接由这里做。

### 5.5 只读锁（12-14 设计定稿并完成，规则部分沿用旧版 `e2f507e:src/features/readonly.ts`）

- 只是防误操作，不是权限保护。点被锁的块不进入编辑，可以拖选、复制文字。**不要快捷键**（去掉旧版的 ⌥ Enter），只用鼠标。
- **属性**：`plugin.property.<ID>/readonly`，标题 `readonly`，复选框，单值，**默认隐藏**。由插件创建；同名冲突、自动修正的规则和标记一样。
- **设置对话框**：6 个标记下面单独一行「只读锁 `readonly`」，「全部标记」不管它。开关存在 `readonly` 属性实体自己身上（`marker-enabled`）。打开时检查、创建、修正属性；关闭时不显示图标、不锁定，值都保留。运行中发现属性配置不对：先自动修正，修不好就关掉开关并提示（和标记转换一样）。
- **三种状态**：没有属性 = 跟随上层，上层都没有就可以编辑；`true` = 锁定；`false` = 解锁（覆盖上层）。实测复选框只有这三种（见第 8 节）。
- **继承只看屏幕上的显示关系**（和 `#drop` 删除线一致）：本节点没有属性时，跟随它显示在里面的那个块；页面正文里最上层的块跟随页面标题；引用、嵌入跟随所在的块，不看原来的父块；放大进入的块是根（不跟随页面）；页面底部的「Linked / Unlinked references」和右侧栏不受这个页面的锁影响。
- **页面标题永远可以编辑**（12-14 改的；12-11 曾定为页面被锁时标题也不能编辑）。
- **图标**（Logseq 自带的 Tabler 图标，16 px，块第一行最右边；12-14 用户看草图确认）：

  | 状态 | 图标 | 单击 | 双击 |
  |---|---|---|---|
  | 自己 `true` | 橙色 `lock` | 临时解锁并进入编辑 | 改成 `false` |
  | 继承来的锁 | 灰色 `lock`，透明度 0.35，悬停 0.9 | 临时解锁并进入编辑 | toast：锁来自上层，先添加属性 |
  | 临时解锁、正在编辑 | 蓝色 `lock-open`（用户选的 A） | 退出编辑（相当于 Esc），恢复锁定 | 自己有属性时切换，否则同上提示 |
  | 自己 `false` | 绿色 `pencil` | 正在编辑时退出编辑（相当于 Esc），不改属性 | 改成 `true` |
  | 继承来的解锁 / 都没设置 | 不显示 | — | — |
  | 页面标题 | 页面自己的值：橙色锁 / 绿色铅笔，垂直居中 | 不做事 | 切换 |

- 单击延迟 **300 毫秒**执行，期间有第二次点击就按双击处理。
- 临时解锁只放行这一次编辑，离开编辑后自动恢复锁定。
- **用其他方式进入被锁的块**（键盘、新建块、API）：插件立即退出编辑（不选中块），提示「点锁图标才能编辑」，3 秒内只提示一次。
- **加、删属性**：块的右键菜单「添加只读属性」（设为 `true`）/「移除只读属性」（删掉属性，恢复跟随上层）；页面在右上角「…」菜单里有同名两项。菜单文字注册时固定，不能按状态显示或隐藏：已有属性再点「添加」、没有属性点「移除」时用 toast 提示；成功也有简短提示。只读锁关着时提示先在设置里打开。也可以用 Logseq 自己的「添加属性」（初始值是 `false`）和 `p a` 显示全部属性后手工删。

## 6. 开发进度

- 分支 **`feat/marker-conversion`**（从 `main` 切出），按顺序提交 3 次：
  1. **骨架和工具链**：清掉旧功能，只留构建配置、国际化框架、测试；Node 26、pnpm（corepack）、TypeScript 6、Vitest 5、ESLint、Prettier；插件 ID 改为 UUID。——**12-11 已完成并提交**。用户已在 Logseq 里卸载旧插件 `marker-time`、加载新插件，在 `plugin-dev` 上确认能启动。
  2. **设置对话框**（第 5.1 节）：**12-11 已完成并提交**。用户确认了草图、工具栏图标 `ti-clock-check`，以及冲突提示后面加「查看」链接（点了关掉对话框，跳到那个同名的东西）。在 `plugin-dev` 上实测通过：冲突提示、创建、自动修正的 toast、总开关、Esc、深色主题。对话框垂直居中，免得被右上角的 toast 盖住。
     - 代码结构：`src/model/`（纯逻辑：`plan.ts` 根据快照算出阻止原因或步骤）、`src/logseq/graph.ts`（API 薄接口）、`src/features/switch.ts`（反复「读快照 → 计划 → 执行」，最多 3 轮，还有步骤就算修不好）、`src/ui/`（对话框）。测试用 `test/fixtures.ts` 里的假图谱。
     - 开关属性改名为 `marker-enabled`，单独提交了一次（用户选的方案 b）。
  3. **标记转换**（第 5.2 节）：**12-11 已完成并提交**。在 `plugin-dev` 上实测通过：真实打字后按 Esc、从一个块直接切到另一个块、两个同名标记、关着的标记、时间无效、页面引用的 uuid 前后不变、行内代码、出现同名标签时自动关掉开关并提示。
     - 代码：`src/model/marker-text.ts`（找标记、解析时间、算转换后的文字）、`src/features/convert.ts`（转换一个块；用 `switchOn(…, { create: false })` 检查和修正，缺东西时报 `missing`）、`src/features/on-exit.ts`（等块离开编辑最多 1.5 秒、等保存最多 3 秒）、`src/logseq/editor-exit.ts`（在主窗口监听 `focusout`，插件卸载时移除）。
  4. **`#drop` 删除线**（第 5.3 节，用户 12-11 追加）：**12-11 已完成并提交**。在 `plugin-dev` 上实测通过：用 `@drop(2026-12-11 16:41)` 转换后父块、子块、孙块加删除线；块引用、右侧栏、放大进入子块时不加；编辑中原样显示；去掉或加回 `#drop` 后 1 秒内更新。**没测嵌入**：2.0.4 的「节点嵌入」没有直接的 API 能建，规则和旧版一样靠 CSS 后代选择器，应该没问题，需要用户在界面里看一下。
     - 代码：`src/model/drop.ts`（样式、按内部名字查询、算出要加或去掉标记的块）、`src/features/drop-strike.ts`（MutationObserver 给新显示的块加 `data-mt-drop`；卸载时清理，并在主窗口留一个清理函数，防止重载时漏掉）。数据库变化后防抖 300 毫秒重新查询；查询出错 3 秒后重试，只提示一次。
  5. **悬停预览修复**（用户 12-11 追加）：**12-11 已完成并提交**。照搬旧版做法：预览出现后 60、200 毫秒时，如果鼠标还在链接上，给链接补发一次 `mousemove`，让 Logseq 取消隐藏计时。在 `mt-hover` 上实测：下方链接 3 次都一直开到 4.5 秒；上方链接照常；鼠标移开后正常关闭。代码在 `src/features/preview-fix.ts`，启动失败只记日志，不影响其他功能。
  6. **`@Name` 转链接**（第 5.4 节，用户 12-11 选的，比只读锁简单）：**12-11 已完成并提交**。在 `plugin-dev` 的 `mt-mention` 页面上实测：打字后按 Esc；`@小明`、`@Dave`、`@done(…)` 混在一起时只写回一次；链接到已有页面时 uuid 一致；邮箱、网址不动；再次编辑后离开不会重复转换。代码：`src/model/mention.ts`（纯函数），接在 `convert.ts` 里，`on-exit.ts` 的触发条件加上了 `@名字`。
  7. **冷启动时静默重试**（12-11 用户重启电脑后发现的误报）：**已完成并提交**（`5c133b0`），用户重启 Logseq 验证过：启动时只记一条警告，3 秒后重试成功，不再弹错误提示。
  8. **只读锁**（第 5.5 节）：**12-14 已完成并提交**（`ca6775a`）。在 `plugin-dev` 的 `mt-ro` 页面上实测通过：设置里打开、关闭；页面 `true`、子块 `false`、孙块 `true` 时各块的图标；点被锁的文字不进入编辑；单击锁图标 300 毫秒后进入编辑、图标变蓝，再单击退出；双击切换自己的值；双击继承来的锁提示；`edit_block` 进入被锁的块被退出并提示；点铅笔退出编辑；引用（`mt-conv` 页面底部）和放大进入时不继承页面；块右键菜单和页面「…」菜单的添加、移除和重复操作的提示；页面标题可以编辑，页面图标单击不做事、双击切换；深色主题；关掉开关后图标消失、可以正常编辑。
     - 代码：`src/model/lock.ts`（纯函数：沿显示链算状态 `lockState`、图标 `lockMark`、点击动作 `iconAction`、命中图标 `onIcon`、样式 `LOCK_STYLE`）、`src/features/lock.ts`（DOM：给每个块的 `.block-row` 加 `data-mt-lock`，图标是 `::after` 加 SVG mask；在主窗口捕获 `pointerdown` 拦截点击；`focusin` 兜底；右键菜单的操作）。`main.ts` 里的 `keepFresh` 是 `#drop` 和只读锁共用的「图谱变化后重新读取、失败时静默重试」。
     - 为了只读锁，把「标记」推广成「功能」（`Feature = Marker | 'readonly'`）：`markers.ts` 加了角色 `lock`、`featureRoles`、`switchRole`；`plan.ts` 的 `planMarker` 改名 `planFeature`，`Snapshot.marker` 改成 `feature`；`switch.ts` 的开关存在 `switchRole` 对应的实体上（标记是标签，只读锁是 `readonly` 属性）。
  9. **`@提及`自动补全**（第 7 节）：12-14 完成，分支 `feat/mention-autocomplete`（从 `main` 的 `13c898c` 切出），提交 `60d6d4c`，已合并到 `main`。`plugin-dev` 的 `mt-complete` 页面实测通过：刚打 `@` 列出 8 人；`@Ja` 只剩 3 人；↓ 再 Enter 插入 `@Jason `、不新建块；`@n` 开头匹配和中间包含之间有细线；Esc 关闭后继续打字不再弹出、仍在编辑；Tab 插入；鼠标点击插入；邮箱不弹；中文输入法拼写「cang」时隐藏、「苍」上屏后显示「苍老师」并能插入；深色主题；离开编辑后全部转成链接，新人 `Newbie` 的页面带上了 `#Person`，提示注明「新建页面，已加 #Person」。后来加了 ⌃N ⌃P，共 170 个测试。
- 分支上的提交（从旧到新）：`03d840a` 骨架和工具链 → `3795be2` 设置对话框 → `0b2cb01` 开关属性改名 `marker-enabled` → `6954d98` 标记转换 → `41249e5` `#drop` 删除线 → `63d1a7b` 悬停预览修复 → `793504c` `@Name` 转链接 → `5c133b0` 冷启动静默重试 → `ff3740f` 12-11 收工时对本文件的更新 → `ca6775a` 只读锁（12-14）。
- 12-14 用户让我把分支合并到 `main`（`--no-ff`），版本 `0.2.0`。
- **12-11 用户的安排**：
  - 界面检查已由用户做完：嵌入时的删除线、命令面板入口、窗口失去焦点的情况。
  - **等所有功能都做完后再统一处理**：manka-2 重建后的界面检查（第 9 节）、版本号改成 `0.2.0`、合并分支、在 manka-2 上启用。
- 旧分支 `fix-conversion-and-datetime` 已废弃并删除（最后提交 `32223e8`）。它的两条修复思路已写进第 5.2 节：每次转换前重新读取、先加标签属性最后删文字；datetime 写本地时间的毫秒时间戳。

## 7. `@提及`输入时的自动补全（12-14 设计并完成，已合并到 `main`）

- 背景（12-11 评估）：Logseq 2.0.4 本身没有 `@` 补全；插件 API 也不能自定义触发字符，需要自己监听编辑框、画补全列表、截获 ↑↓/Enter/Tab/Esc。难点：跟着光标的列表；这些键 Logseq 自己也在用，截错会破坏编辑；中文、日文输入法（还没上屏时不能触发，也不能抢输入法的回车）；往编辑框插入文字后要让 Logseq 知道内容变了。

**12-14 用户的决定**
- 选中后插入的就是 `@Name`，不在补全时转成链接；转链接交给离开编辑时的 `@Name` 转换（第 5.4 节）。
- 候选只要带 `#Person` 标签的页面（前提是确认这些标签的来历，已查，见下）。
- **新需求**：`@Name` 转换时如果这个人的页面不存在，新建页面时自动加上 `#Person`。（改变第 5.4 节「页面不存在时由 Logseq 新建」的做法；已存在的页面不管有没有 `#Person` 都不动。）
- 排序：用户问有哪些可选的；没有其他信息就按字符串升序。

**12-14 在 manka 上查 `#Person` 的结果（只读）**
- `#Person` 是用户标签 `user.class/Person`，和 17 个人的页面**都建于 2026-11-25 16:53:44**，即从 DEVONthink 整批导入的时刻。导入规则页里写着「每人一个页面，打自定义标签 `#Person`；`@Holden` → `[@Holden]([[Holden]])`」。所以标签是**导入时**加的，不是插件转换时加的；导入之后没有新建过人。
- `[@名字]([[…]])` 链接一共指向 26 个页面：17 个人全部带 `#Person`；另外 9 个不是人：`types`、`mdx-js`、`date-fns`、`tailwindcss`、`nuxt`、`conform-to`、`mini`、`me`（页面都建于 2026-12-10 17:54～17:55），以及 `002`（2026-11-30）。前 8 个来自 npm 包名之类的文字（如 `@types/node`），是旧插件当时误转换出来的空页面。
- 新插件的规则原来也会误转 `@types/node`，12-14 已改（第 5.4 节）。**清理 manka 里那 9 个误转的链接和空页面另做**：先列清单给用户确认。
- **12-14 清单（只读查的）**：9 个页面都是空页面（没有内容块，只有 `Page` 标签），各只被 1 个块引用：
  | 页面 | 所在页面 | 块里现在的写法 | 原文应是 |
  |---|---|---|---|
  | types | 25-0918 | `升级 react-router 和  [@types]([[types]])/compression` | `@types/compression` |
  | mdx-js | 25-0918 | `升级 [@mdx-js]([[mdx-js]])/rollup 包` | `@mdx-js/rollup` |
  | date-fns | 25-0918 | `升级 [@date-fns]([[date-fns]])/tz 包` | `@date-fns/tz` |
  | tailwindcss | 25-0918 | `升级 [@tailwindcss]([[tailwindcss]])/vite 包` | `@tailwindcss/vite` |
  | nuxt | 25-1113 | `升级 [@nuxt]([[nuxt]])/ui 到 V4` | `@nuxt/ui` |
  | conform-to | 25-0918 | `升级 [@conform-to]([[conform-to]])/zod 和 zod` | `@conform-to/zod` |
  | mini | 各系统账号信息 | `值班 分別用 這三台 [@mini]([[mini]])` | `@mini`（可能指 Mac mini，不是人） |
  | me | ui-2 | ``合并 `feat/ui-2-57` 分支到 `test` [@me]([[me]])`` | `@me` |
  | 002 | runPlanFollow 接口文档 | `Nov 30, 2026 · [@002]([[002]])`（块建于 11-30） | `@002` |
  - 前 6 个是包名：我的建议是把块里的链接恢复成原文，再删掉空页面；新规则不会再转换它们。
  - 后 3 个恢复成 `@xxx` 后，下次编辑那一块时会被**重新转换**，还会被当成新人加上 `#Person`；要用户决定：保留链接、去掉 `@`、放进行内代码，还是别的。
  - **12-14 用户决定**：`mini`、`me` 是人名 → 页面改名为 `Mini`、`Me`，加 `#Person`，块里的文字改成 `[@Mini]`、`[@Me]`。6 个包名和 `002` 不是人名 → 块里恢复原文（`@types/compression`、`@002` 等），7 个空页面删除（进回收站）。按新规则，以后编辑这些块也不会再转换。用户切到 manka 后执行，执行前先给用户看每块改前改后的文字。
  - **12-14 已执行**（用户确认改前改后对照后）：9 个块用 `updateBlock` 按原始写法（保留 `[[uuid]]`，块里没有 `#[[`）写回；`mini`、`me` 用 `renamePage` 改为 `Mini`、`Me`，`addBlockTag` 加 `#Person`；7 个空页面确认没有引用、没有块后 `deletePage`，进了回收站。核对：9 块文字正确；没有新建任何实体；被改动的只有这 9 块、2 个人的页面和 5 个所在页面（块改了，所在页面的更新时间会跟着变）；`#Person` 现在 19 人，名字全部符合新规则；没有块引用回收站里的页面。执行前 manka 有 12-14 12:33 的自动备份（`backup/manka-20261214T033340Z`），9 块原文另存在会话临时目录 `dbg/manka-cleanup/plan.json`（可能被清掉）。
- 被提及的次数（链接数）：Holden 39、Jay 30、Dave 26、Sam 21、Haina 18、Jason 9、Carver 8、Yoyo 8、Noah 5、Wind 4、Jackson 3、苍老师 3、Lemon 3、Hanna 2、Emma 1、Mason 1、Shireen 1。12-14 当天已有新块 `@Holden` 被新插件正确转换。

**12-14 用户：先画草图，确认后按我推荐的 4 点做**（第 0 节那 4 点：排序、找不到 `Person` 标签时不加并提示、改规则排除 `@xxx/`（清理旧的误转另做）、补全细节）。
- 草图（画布）：https://claude.ai/artifact/3tuPvFfqxfCFPJAxW4Qvfi ，6 种情况：刚输入 `@`（列出最近被提及的 8 人）、`@ja`、`@n`（开头匹配和中间包含之间一条细线）、中文名、选中以后、没有这个人。用 manka 的真实人名和最近被提及的日期。
- 草图里我加的、等用户确认的：每条右边显示最近一次被提及的日期（灰色）；左边是名字首字母的圆形头像；选中后插入 `@Jay` **加一个空格**（中文后面直接接字时，名字会和后面的中文连成一个名字，例如 `@Jay沟通`）；没有这个人时，离开编辑后的提示写「已链接：@Zed（新建页面，已加 #Person）」。
- **12-14 用户确认了草图**（包括这 4 处细节），按推荐做。草图 ③ 我画漏了 Holden（名字里也有 n，又是最近被提及的，应在 Noah 之后），代码是对的。

**最终规则（已实现）**
- 候选：图谱里唯一一个标题为 `Person` 的标签下的页面（不在回收站），名字要能被 `@Name` 转换（字母、数字、`_`、`-`），带空格的名字不列出。
- 弹出条件：光标正好在 `@xxx` 的末尾；`@` 前面是行首或不是「字母、数字、`_`、`/`、`[`、`@`、`.`、`-`」（和转换规则一致，所以邮箱、网址不弹）；光标后面不是名字字符；不在代码、链接、未闭合的行内代码里。没有匹配就不显示。
- 排序：名字开头匹配的在前，中间包含的在后（中间一条细线）；同组按「最近被提及」从近到远（引用这个页面的块里最新的 `created-at`），再按名字（`localeCompare`）。最多 8 条。右边显示最近被提及的月-日。
- 按键（在主窗口捕获阶段拦截，只在列表打开、编辑框是事件目标时；纯函数 `listKey` 决定）：↑↓ 或 ⌃N ⌃P（12-14 用户追加，Emacs 习惯）循环选择，Enter/Tab 插入（Shift+Tab 不拦），Esc 关闭并记住这个 `@`（同一个 `@` 不再弹出，直到打别的 `@`）。带 ⌘、⌥ 的组合、其他 Ctrl 组合都不拦。实测 ⌃N ⌃P 在列表里移动，文字和光标不动、不退出编辑。输入法拼写时（`isComposing` 或 `key === 'Process'`）一律不拦；`compositionstart` 时隐藏列表，`compositionend` 后重新计算。
- 插入：选中 `@` 到光标这一段，用 `document.execCommand('insertText')` 换成 `@Name `（光标后已有空白就不再加空格），可以撤销。鼠标用 `mousedown` 并 `preventDefault`，编辑框不失焦。
- 列表画在 Logseq 主窗口的 `body` 上（`position: fixed`，不在 Logseq 的 React 树里），位置用「复制编辑框样式的隐藏 div」算出 `@` 的坐标，放在 `@` 那一行下面，放不下就放上面。颜色用 Logseq 的 CSS 变量，深色主题自动适配。编辑框失焦、页面滚动时关闭。
- 人员名单在每个 `@` 开始时读一次（两条查询），同一个 `@` 打字期间不重读。
- 代码：`src/model/mention-complete.ts`（纯函数：`findTrigger`、`rankPeople`、`insertion`、查询和 `toPeople`）、`src/features/person.ts`（找 Person 标签、读人员名单，转换也用）、`src/features/mention-complete.ts`（DOM、事件）、`src/features/convert.ts`（新人加 `#Person`）。

## 8. Logseq 2.0.4 实测结论

### 插件 API

| 操作 | 结果 |
|---|---|
| `upsertProperty` 改**插件自己的**属性（类型、`hide`） | ✅ 可以 |
| `upsertProperty` 改**用户**属性 | ❌ 按名字调用时，不会改用户属性，而是**另建一个同名的插件属性**；用户属性的类型插件改不了 |
| `addTagProperty` / `removeTagProperty` | ❌ **对所有标签都报 `Not a valid tag`**，是 Logseq 的 bug：取到的标签数据里 `tags` 是数字 ID，判断代码却在找内部名字 |
| 给标签增删标签属性的替代办法 | ✅ `upsertBlockProperty(标签uuid, ':logseq.property.class/properties', [属性id…])` 只会**追加**；`removeBlockProperty(标签uuid, ':logseq.property.class/properties')` 会全部删除，再追加。对用户标签和插件标签都有效 |
| `createTag(name, {tagProperties})` | ✅ 建标签时一起挂上标签属性 |
| `createTag`、`upsertProperty` 新建 | 建在插件命名空间 `plugin.class.<插件ID>/…`、`plugin.property.<插件ID>/…`，**不带后缀** |
| 写值时用完整内部名字，例如 `upsertBlockProperty(uuid, ':user.property/x', v)` | ✅ 写到已有属性上；只写短名字时，Logseq 会自动对应到插件自己的命名空间 |
| 在块里写入 `#xxx` 文字 | 按名字匹配已有标签（包括插件标签）；没有匹配的标签时，新建**用户标签**（带后缀） |

- 插件命名空间 = `plugin.class.` / `plugin.property.` + 插件 ID。插件 ID 来自 `package.json` 的 `logseq.id`，Logseq 只去掉空格和开头的 `:`、`_`。
- **插件 ID 必须和数据里的命名空间一致**：用别的 ID（例如旧的 `marker-time`）运行插件，会建出 `plugin.property.marker-time/done-time` 这样的重复属性。

### 命名空间的区别

| | 插件命名空间 | 用户命名空间 |
|---|---|---|
| datetime 值链接到当天日记页 | 不链接 | 链接（仅当那天的日记页已存在），块会出现在日记页的「Linked references」里 |
| 输入 `#名字` 时的补全列表 | **不显示**插件标签，只有「New tag xxx」；但按回车或 Esc 后仍然对应到已有的插件标签，不会建重复的 | 正常显示 |
| 界面里新建 | — | 固定加随机后缀（`-` + 1 个非数字字符 + 7 位 nanoid）。只有测试用的环境变量 `LOGSEQ_STABLE_IDENTS` 能关掉，不建议使用 |

### 属性和标签

- **界面的属性列表会显示插件属性**（12-11 查源码确认）：`frontend/worker/handler/property.cljs` 的 `get-all-properties` 只排除回收站里的、不公开的内置属性和少数不适合的，插件属性按「用户属性 → 插件属性」排序后照样列出。所以用户能在属性面板里给块加插件的属性。（`#` 补全里不显示插件标签，是另一回事。）
- 数据库 worker 的源码在 app.asar 的 `js/db-worker.js.map` 里（`db-worker-node.js.map` 在根目录），格式和 `main.js.map` 一样。

- 「Hide by default」设在**属性**上，用到这个属性的所有块同时隐藏或显示。
- 默认值（`default-value`）只支持 `default`（文本）、`number`、`checkbox`。
- 内部名字只允许 ASCII：生成时只保留字母、数字、`-`、`_`；数字开头会加前缀 `NUM-`；中文会被去掉；中文内部名字过不了导入校验。
- 查询语句 `(property :user.property/xxx "值")` 里写的是内部名字。
- 块上的标签有两种显示：写在正文里（`#xxx` 是文字的一部分），或者显示在行尾（在行末从补全列表回车选中时，Logseq 会把它移出正文）。两种都是块的标签，查询结果相同。
- 属性类型：`default`（文本，每个值是一个独立的文本块实体）、`datetime`（数字）、`date`（指向日记页，没有时间）、`checkbox` 等。属性实体上的类型字段是 `:logseq.property/type`。

### 建标签时的冲突（12-11 在 `plugin-dev` 上实测）

- **`createTag` 从不拒绝**：已有同名的普通页面、用户标签时，它都会再建一个插件标签，两者并存，界面上分不出来。所以**插件必须自己先查冲突**。
- 内部名字**区分大小写**：`createTag('revert')` 和 `createTag('Revert')` 建出两个不同的标签（`…/revert`、`…/Revert`）。
- `createTag` 遇到**完全相同的内部名字**时返回已有的标签，不会重复建。`upsertProperty` 也一样（新建的属性 uuid 由内部名字决定，形如 `00000002-…`）。
- **查冲突的方法**：`:block/name` 是标题转小写，用它查出所有同名实体，内部名字不是本插件的就算冲突。普通页面的 `:block/tags` 是 `:logseq.class/Page`，标签是 `:logseq.class/Tag`。
- 查找 API：`getTag` 接受内部名字（带不带开头的 `:` 都行）；`getTag(名字)` 返回一个；`getTagsByName(名字)` 返回**所有**同名标签，包括插件标签（所以 `#drop` 删除线按名字也能找到插件标签，但会混进同名的用户标签）；`getProperty(名字)` 返回插件自己的属性。
- `getBlockProperties(标签uuid)` 返回的 key 是完整内部名字，例如 `:plugin.property.<ID>/marker-enabled`。
- **自动修正实测可行**（12-11，属性还没有值时）：
  - 类型、单值/多值、默认隐藏：`upsertProperty('done-time', {type, cardinality, hide})` 就能改回。按短名字调用时，对应到插件自己的属性（按内部名字，不看标题）。
  - 标签属性：先 `removeBlockProperty(标签uuid, ':logseq.property.class/properties')`，再 `upsertBlockProperty(标签uuid, ':logseq.property.class/properties', [属性id])`。
  - 标题被改：`renamePage(uuid, '原来的名字')` 对标签和属性都有效。按名字查不到改了名的实体，所以插件自己的实体要按内部名字查。
- 从插件里用 `logseq.DB.datascriptQuery` 取 pull 结果，key 会被改写：`id`、`uuid`、`ident`、`title`、`name`、`tags`、`cardinality`（值是 `:db.cardinality/one`），其余保留完整名字，例如 `:logseq.property/type`、`:logseq.property/hide?`、`:logseq.property.class/properties`、`:plugin.property.<ID>/marker-enabled`。没设置的属性不会出现在结果里。
- 在块里输入 `#confirm` 再按 Esc，会建出用户标签 `user.class/confirm-<后缀>`，块的标题变成 `typed #[[<标签uuid>]]`。
- `create_page('Drop')` 在已有同名标签 `drop` 时**不会新建页面**，而是返回那个标签。从主窗口调用 `logseq.api.create_tag('Drop')` 会建出 `plugin.class._test_plugin/Drop`，可以用来制造「其他插件的同名标签」冲突，事后用 `delete_page(uuid)` 删掉。
- `plugin-dev` 里保留了冲突样本：普通页面 `date`、普通页面 `Revert`、用户标签 `confirm`（在页面 `mt-exp` 的块里），以及插件标签 `done`、`update`、`drop`（都已打开，`marker-enabled = true`）。
- 还留着一个改名前的旧属性 `plugin.property.<ID>/enabled`，已经没有值了。`removeProperty('enabled')`、`removeProperty(内部名字)`、`delete_page(uuid)` 都删不掉它（12-11 实测），只能在界面里手动删。

### 编辑和保存

- 编辑中的块对应一个 `<textarea id="edit-block-<块的uuid>">`。
- **Logseq 窗口不在前台时**（`document.hasFocus()` 为 `false`），退出编辑不会触发 `focusout`，插件收不到离开编辑的通知。实际使用时离开编辑一定是在 Logseq 里操作的，不受影响；用调试端口测试时要先发 `Emulation.setFocusEmulationEnabled({ enabled: true })`。
- 2.0.4 里 `{{embed}}` 已弃用（界面提示改用「/节点嵌入」），没有直接建嵌入的 API。块引用在 DB 版写成 `[[块uuid]]`，`((uuid))` 不会被识别。
- 停止输入约 0.3～1 秒后，内容就写进数据库，这时块仍在编辑状态；离开编辑时会再保存一次。（12-11 在 `plugin-dev` 上实测）
- `check_editing` 返回正在编辑的块的 uuid，没在编辑时返回 `false`。
- **块文字的三种形式**（12-11 实测）：
  - 数据库里存的 `title`：引用写成 id，例如 `typed #[[<标签uuid>]]`、`[[<页面uuid>]]`。
  - `fullTitle`：引用全部换成名字，例如 `typed #confirm`。
  - 编辑框（textarea）里的文字：也是名字形式，例如 `typed #confirm`。Logseq 进入编辑时把 id 换成名字；同名实体不止一个时，按源码会保留 `[[uuid]]` 不换。
- **`updateBlock` 写回文字的坑**（12-11 实测并查了源码）：
  - 写 `[[uuid]]`：按 uuid 找到原来的实体 ✅。
  - 写 `#[[uuid]]`（数据库里存的原始写法）：❌ **新建一个名字就是 uuid 的垃圾用户标签**（`user.class/NUM-<uuid>-<后缀>`）。所以不能把 `title` 原样写回。
  - 写名字（`#confirm`、`[[confirm]]`）：按名字重新解析。有同名实体时可能绑到别的那个上；原来写在文字里的标签，文字里没了就会从块上去掉。
  - 源码：`update_block` → `editor-handler/save-block!` → `save-block-inner!` → `wrap-parse-block`（`frontend/handler/db_based/editor.cljs`）。它只拿块的 uuid 和新文字去解析，「已知引用」只来自编辑器状态 `:editor/block-refs`（用户在补全列表里选过的），不用块原来的引用；最后 `title-ref->id-ref` 把名字换成 id。**Logseq 自己的编辑器保存时走的就是这条路**：用户离开编辑时，编辑框里的文字就是这样解析的。
  - 用 `addBlockTag` 加的标签（不在文字里）在之后 `updateBlock` 时不会丢。
- Logseq 源码可以从 app.asar 里取出 `js/main.js.map`：它是带 `sections` 的 source map，每个 section 的 `map` 里有 `sources` 和 `sourcesContent`。

### 整图导出和导入（`export_edn` / `import_edn`）

- `logseq.api.export_edn({'export-type': 'graph'})` 导出的是 **datoms 格式**：原始的 `[实体ID 属性 值]`，所有 uuid、时间戳都在。不会导出 `block/tx-id`、用户邮箱等少数字段和图谱 ID。
- 返回值是 ClojureScript 的 map，要从压缩后的字段（当时是 `na` 数组）里取出 `export-body` 这个 transit 字符串。
- 用 `import_edn` 导入 datoms 格式时，会**先对目标图谱的每个实体执行 `retractEntity`，再写入全部数据**：
  - ✅ 导入**全新的空图谱**：结果和数据完全一致。
  - ❌ 导入**已有数据的图谱**（包括重复导入）：会丢数据。**只能往空图谱导入一次。**
- 导入时 Logseq 会删掉校验不通过的「disallowed key」字段，可能连带删掉其他字段（旧版字段 `:block/pre-block?` 让 `:block/order` 也一起被删了）。
- 非 datoms 格式（`:properties`、`:classes`、`:pages-and-blocks`）可以新建用户和插件命名空间的标签、属性，例如：
  ```js
  JSON.stringify(['^ ',
    '~:properties', ['^ ', '~:plugin.property.<ID>/done-time', ['^ ',
      '~:logseq.property/type', '~:datetime', '~:block/title', 'done-time',
      '~:db/cardinality', '~:db.cardinality/one', '~:logseq.property/hide?', true]],
    '~:classes', ['^ ', '~:plugin.class.<ID>/done', ['^ ',
      '~:block/title', 'done', '~:build/class-properties', ['~:plugin.property.<ID>/done-time']]]
  ])
  ```
  不能修改已有属性的类型（报 `imported properties conflict with the current graph`），也不能修改已有标签的标签属性（被跳过）。

### 只读锁相关（12-14 在 `plugin-dev` 上实测）

- **复选框属性的值**只有三种情况：没有属性、`true`、`false`。`upsertBlockProperty(uuid, 内部名字, false)` 存的是 `false`（不是删掉）；`removeBlockProperty` 删掉后查询不到任何值。
- 在 Logseq 界面里给块加复选框属性时，初始值是属性的默认值（`:logseq.property/scalar-default-value`），没有默认值就是 **`false`**（源码 `frontend/components/property.cljs`）。
- **页面的 DOM**：页面标题本身也是一个 `.ls-block[blockid=页面uuid]`，在 `.ls-page-title` 里；页面正文的块在同一个 `.page` 下的 `.ls-page-blocks > .page-blocks-inner` 里。标题**不是**正文块的 DOM 祖先，所以按显示关系继承时要专门处理：遇到 `.ls-page-blocks` 就去找同一个 `.page` 里的标题块。放大进入某个块时没有标题块。「Linked references」不在 `.ls-page-blocks` 里。
- 块的结构：`.ls-block > .block-main-container … .block-content-or-editor-inner > .block-row`。不编辑时 `.block-row` 里是 `.block-content-wrapper > .block-content`，编辑时 `.block-content` 换成 `textarea#edit-block-<uuid>`，但 **`.block-row` 一直在**，所以图标放在它上面。子块在 `.block-children-container` 里，是 `.block-main-container` 的兄弟。
- **点击拦截在 2.0.4 上有效**：在主窗口捕获阶段对 `pointerdown` 调 `stopPropagation`，点块不会进入编辑，拖动仍能选中文字。
- 插件 API 有 `registerBlockContextMenuItem`（块圆点的右键菜单）和 `registerPageMenuItem`（页面右上角「…」菜单，回调参数 `page`，用 `getPage` 取 uuid）。菜单项的 DOM 是 `.ui__dropdown-menu-item`；菜单很长，窗口矮时下面的项要滚动才看得到。
- 主窗口的 `logseq.api.set_theme_mode('dark' | 'light')` 可以切换主题，用来截图检查深色效果。
- 页面有隐藏属性后，标题下面会出现 Logseq 自己的「显示隐藏属性」和「添加属性」，是正常现象。

### 输入和编辑框（12-14 为 `@提及`补全实测）

- 在主窗口 `keydown` 捕获阶段对 ↑↓、Tab、Enter、Esc 调 `preventDefault` + `stopImmediatePropagation`，Logseq 不会跳块、缩进、新建块、退出编辑。
- `document.execCommand('insertText', false, 文字)`（先 `setSelectionRange` 选中要替换的部分）插入的文字，Logseq 照常保存，也能撤销。
- 输入法拼写时的 `keydown` 带 `isComposing: true`。
- **坑：Logseq 记着「输入法正在拼写」**。用 CDP 模拟时，如果 `Input.imeSetComposition` 之后没有正常上屏（例如拼写中按了 Enter，焦点跑到新块），`compositionend` 不会触发，Logseq 之后**所有的输入都不保存**（编辑框里有字，数据库里是空的），直到再完整拼写一次（`Input.imeSetComposition` 再 `Input.insertText`，会触发 `compositionend`）。测试输入法时一定要以上屏结束。
- `updateBlock` 写入 `[[新名字]]` 后，页面在调用返回时就已经建好；马上 `addBlockTag(页面uuid, 标签uuid)` 可以给页面加标签。
- 用 `import_edn`（非 datoms 格式）可以建出没有后缀的用户标签和带标签的页面，用来准备测试数据：`['^ ', '~:classes', ['^ ', '~:user.class/Person', ['^ ', '~:block/title', 'Person']], '~:pages-and-blocks', [['^ ', '~:page', ['^ ', '~:block/title', 'Holden', '~:build/tags', ['~:user.class/Person']], '~:blocks', []]]]` 的 JSON，传给主窗口的 `logseq.api.import_edn(字符串)`。在块里打 `#Person` 建标签的测试没成功，原因是上面那个输入法的坑。

### 其他

- **冷启动时插件比数据库先就绪**（12-11 重启电脑后发现）：Logseq 刚启动时，插件的 `ready` 已经执行，但调用 `logseq.DB.datascriptQuery` 会报 `Error: db-worker has not been initialized`。几秒后再查询就正常了。插件的做法（12-11 修复，用户确认）：这个错误静默重试（每 3 秒），只写 `console.warn`；连续 30 秒还不行，或者遇到别的错误，才弹一次提示。逻辑在 `src/model/failures.ts`。
- 删除页面会先进回收站（页面上会带 `:logseq.property/deleted-at`）。
- Logseq 的语言代码：`en`、`zh-CN`、`zh-Hant`、`ja` 等。
- **页面引用悬停预览自动关闭的 bug**（12-11 在 `plugin-dev` 的测试页面 `mt-hover` 上复测，2.0.4 仍然存在）：
  - **只在预览往上弹时出现**，也就是链接在窗口下半部分时。链接在上半部分、预览往下弹时正常。所以平时不一定注意得到。
  - 时间线：鼠标停在链接上约 1 秒后预览出现，第一帧渲染在鼠标正下方（y=496..506，链接在 y≈508），随即移到链接上方；约 0.6 秒后关闭，鼠标全程没动。
  - 原因（旧版注释）：预览第一帧盖住鼠标，链接收到 `mouseleave`，启动 300 毫秒的隐藏计时；只有鼠标在链接上再动一下，或者移进预览，计时才会取消。
  - 测试方法：先开启模拟焦点，用 `Input.dispatchMouseEvent` 的 `mouseMoved` 移到链接上，然后每 50 毫秒查一次 `.ls-preview-popup` 是否存在。
- 打开一个页面时，Logseq 会自动给它的「Linked references」建一个视图配置实体，属于正常现象。
- DOM 结构：块是 `.ls-block[blockid]`；正文在 `.block-content-inner`（标题行）和 `.block-body` 里。

## 9. manka-2 重建记录（2026-12-11，已完成）

- **数据源**：manka 备份 `~/logseq/graphs/manka/backup/manka-20261210T182431Z`，先在界面用「Import → SQLite」导成临时图谱 `manka-source`，再导出、转换，导入全新的空图谱 manka-2。
- **转换内容**：
  - 6 个标记标签和属性改为插件命名空间（UUID）。它们原来已经是一对一、datetime、默认隐藏。
  - 其余 55 个用户标签和属性去掉后缀（例如 `user.class/Work-impK5yni` → `user.class/Work`）。
  - 「疑问」标签内部名字改为 `user.class/yiwen`，标题不变（中文不能当内部名字）。
  - 去掉 3230 条只因 `xx-time` 的值产生的日记页引用。
  - 两个查询块里的 `:user.property/state-XzD4nGVD` 改成 `:user.property/state`。
  - 去掉 `Readonly` 属性及其值、引用、视图；去掉回收站里的 `mt-migration-scratch`；去掉 1 个块上的旧版字段 `:block/pre-block?`。
- **核对结果**：导入后重新导出逐条比较，71675 条记录全部一致，只多了 3 条 Logseq 自动补上的收藏夹引用。uuid、创建时间、修改时间都保留原值。
- **数量**：done 2584、date 672、confirm 88、update 4、revert 1、drop 1。
- **manka-2 里还没有 `marker-enabled` 属性**：以后在 manka-2 上打开开关时，插件会建它，其他应该「全部正常」。
- **待用户在界面中检查**：2026-12-10 日记页上「002-1876 …深色样式」的位置、`done` 标签页、日记页底部「Linked references」里不应再有当天完成的任务、两个查询块、收藏夹、「疑问」标签页。

### 12-14 检查（图谱已改名为 manka，只读检查）

- **插件**：已加载并正常启动。冷启动时 `#drop` 和只读锁各读失败一次（数据库还没准备好），按设计静默重试后正常。
- **标签和属性**：6 个标记标签、6 个 `xx-time` 属性都在插件命名空间里，配置正确（datetime、单值、默认隐藏，每个标签只有自己的时间属性），没有同名冲突。`marker-enabled`、`readonly` 还不存在（开关都没打开过），打开时插件会建。图谱里没有其他插件命名空间的东西。
- **数量**：done 2583、date 672、confirm 88、update 4、revert 1、drop 1，每个都有对应的时间。done 比 12-11 记的 2584 少 1：重建以后图谱里只新建了 12-14 的日记页，没有别的改动，回收站是空的；最可能是重建时删掉的 `mt-migration-scratch`（2 个实体：页面和一个块）里那个块带着 `#done`，12-11 的数字是在删之前数的。没有拿旧数据核对。
- 文字里还有 `@done(` 的 2 个块都在「DEVONthink → Logseq 导入规则清单」页面，写在行内代码里，是说明文字，插件不会转换。
- `#done` 块不再引用日记页（0 个）。`#drop` 块（`002-499` 页面）正常显示删除线。只读锁没打开，不显示图标。
- 「任务管理」页两个查询块用 `:user.property/state`，「进行中」显示 3 条；「已归档」是折叠的。「疑问」标签 6 个块。收藏夹正常。
- 「002-1876 适配计划中心在深色主题时的深色样式」在页面 `26-1217` 上，`done-time` 是 2026-12-08 15:05；2026-12-10 日记页上没有块，只有 `26-1217` 的一个引用。（12-11 记的「看这一块在 12-10 日记页上的位置」，原来要确认什么没记下来，交给用户判断。）
- **标签页表格开头是空白的**：用脚本跳到标签页时，表格的「标签」「done-time」「创建日期」等列是空的；鼠标在表格上动一下就全部显示。这是 Logseq 表格的懒渲染，不是数据问题，平时用鼠标操作看不到。截图检查表格时要先发几次 `mouseMoved`。

## 10. 调试方法

- 用户用 `open -a Logseq --args --remote-debugging-port=9222` 启动 Logseq（要先完全退出），就可以通过 Chrome DevTools Protocol 控制它。HTTP API 在 `127.0.0.1:12315`。
- Node 22 及以上自带 WebSocket；Node 20 要加 `--experimental-websocket`。沙箱会挡住本机端口，访问时要关闭沙箱。
- 连接方式：`fetch('http://localhost:9222/json')`，找 `type` 为 `page`、`url` 以 `lsp://logseq.com/index.html` 开头的目标，用它的 `webSocketDebuggerUrl` 连接，再用 `Runtime.evaluate`（`awaitPromise: true`、`returnByValue: true`）执行代码。
- 主窗口里有 `logseq.api.*`（snake_case，例如 `get_current_graph`、`get_block`、`edit_block`、`check_editing`、`exit_editing_mode`、`datascript_query`）。从主窗口调用时的身份是 `_test_plugin`。`get_current_graph` 要放在 `async` 函数里 `await`。**改动数据前先检查当前图谱名是 `logseq_db_plugin-dev`。**
- **以插件的身份调用 API**：先 `Runtime.enable`，收集 `Runtime.executionContextCreated` 事件里的各个执行环境，找到 `logseq.baseInfo.id === '<插件ID>'` 的那个，用它的 `contextId` 执行。
- **模拟键盘输入**：先 `Page.bringToFront`，`edit_block(uuid)` 进入编辑，再逐字发 `Input.insertText`；按键用 `Input.dispatchKeyEvent`。注意 `create_page` 会自带一个空块。
- **重载插件**：`await LSPluginCore.ensurePlugin('<插件ID>').reload()`；插件列表：`LSPluginCore.registeredPlugins`。
- **读插件日志**：先 `Runtime.enable`，会回放已有的 console 日志，按日志前缀过滤。
- **截图**：`Page.captureScreenshot`；**模拟鼠标**：`Input.dispatchMouseEvent`。
- **切换图谱**：插件 API 做不到，要用户在界面里切换。
- **查 Logseq 源码**：`/Applications/Logseq.app/Contents/Resources/app.asar` 里带着 cljs 源码（source map）：前端在 `js/main.js.map`，浏览器里的数据库 worker 在 `js/db-worker.js.map`，桌面版的 worker 进程在根目录的 `db-worker-node.js.map`。它们是带 `sections` 的 source map，下面的脚本把源码整理成「文件名 → 内容」的 JSON，再用 `str.find` 搜函数名（例如 `(defn create-db-ident-from-name`）。不要用前面带长上下文的正则，会非常慢。
  ```python
  # python3 asar.py js/main.js.map asar/sources.json
  import json, struct, sys
  src, (inner, out) = '/Applications/Logseq.app/Contents/Resources/app.asar', sys.argv[1:3]
  with open(src, 'rb') as f:
      f.seek(12); n = struct.unpack('<I', f.read(4))[0]
      header = json.loads(f.read(n)); base = (16 + n + 3) & ~3
      node = header
      for part in inner.split('/'): node = node['files'][part]
      f.seek(base + int(node['offset'])); m = json.loads(f.read(node['size']))
  files = {}
  for sec in (m.get('sections') or [{'map': m}]):
      mp = sec['map']
      for s, c in zip(mp.get('sources', []), mp.get('sourcesContent') or []):
          if c and s not in files: files[s] = c
  json.dump(files, open(out, 'w'))
  ```
- **Logseq 界面文字的各语言译法**：词典编译在 app.asar 的 `js/main.js` 里，每种语言是一个 `$APP.ee([键…],[文字…])`，各语言的键是同一组变量名。按键把英文和别的语言对上，就能查到界面上的实际译法（12-14 用来写 README，例如 Load unpacked plugin = 手动载入插件 = 展開されたプラグインをロード）。
- **备份文件**：`~/logseq/graphs/<图谱>/backup/<图谱>-<UTC时间>Z/db.sqlite`，目录名是 UTC 时间。要读数据请用「Import → SQLite」导成临时图谱。
- **transit 解析**：在临时目录 `npm install transit-js`，用 `transit.reader('json')` / `transit.writer('json')`。
- 调试脚本放在会话的临时目录里，**重启电脑后会被清掉**（12-11 已发生过一次），需要时按下面重建 `lib.mjs`，用 `fnm exec --using=26 node <脚本>` 运行（要关闭沙箱）：
  ```js
  // lib.mjs: connect() → { ws, send, ev（主窗口执行）, pv（以插件身份执行）, guard（确认是 plugin-dev）, shot（截图） }
  export const PLUGIN_ID = 'b0509291-1519-4e1c-92cf-b0a8a4e79b4c'
  export const sleep = ms => new Promise(r => setTimeout(r, ms))
  export async function connect () {
    const t = (await (await fetch('http://localhost:9222/json')).json()).find(x => x.type === 'page' && x.url.startsWith('lsp://logseq.com/index.html'))
    const ws = new WebSocket(t.webSocketDebuggerUrl)
    await new Promise(r => (ws.onopen = r))
    let id = 0
    const pending = new Map(), contexts = []
    ws.addEventListener('message', e => {
      const m = JSON.parse(e.data)
      if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) }
      if (m.method === 'Runtime.executionContextCreated') contexts.push(m.params.context)
    })
    const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
    const run = async (expr, contextId) => {
      const m = await send('Runtime.evaluate', { expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true, ...(contextId ? { contextId } : {}) })
      if (m.result?.exceptionDetails) throw new Error(JSON.stringify(m.result.exceptionDetails.exception?.description ?? m.result.exceptionDetails).slice(0, 800))
      return m.result?.result?.value
    }
    const ev = expr => run(expr)
    let pluginCtx
    const pv = async expr => {
      if (!pluginCtx) {
        await send('Runtime.enable'); await sleep(800)
        for (const c of contexts) {
          try { if (await run(`return typeof logseq !== 'undefined' && logseq.baseInfo && logseq.baseInfo.id`, c.id) === PLUGIN_ID) { pluginCtx = c.id; break } } catch {}
        }
        if (!pluginCtx) throw new Error('plugin context not found')
      }
      return run(expr, pluginCtx)
    }
    const guard = async () => {
      const g = await ev(`return (await logseq.api.get_current_graph()).name`)
      if (g !== 'logseq_db_plugin-dev') throw new Error('wrong graph: ' + g)
    }
    const shot = async file => {
      const fs = await import('node:fs')
      const m = await send('Page.captureScreenshot', { format: 'png' })
      fs.writeFileSync(file, Buffer.from(m.result.data, 'base64'))
    }
    return { ws, send, ev, pv, guard, shot }
  }
  ```
- 常用片段：
  - 模拟窗口有焦点（否则离开编辑收不到 `focusout`）：`await send('Emulation.setFocusEmulationEnabled', { enabled: true })`
  - 进入、离开编辑：`ev("await logseq.api.edit_block('<uuid>'); return 1")`，再 `ev("await logseq.api.exit_editing_mode(); return 1")`，之后等 2.5 秒再查结果
  - 打开设置对话框：`ev("document.querySelector('[data-on-click=\"openSettings\"]').click(); return 1")`；对话框里的元素用 `pv` 查（它在插件的 iframe 里），例如 `.mt-row`、`.mt-master`、`.mt-close`
  - 读插件日志：`send('Runtime.enable')` 后收 `Runtime.consoleAPICalled`，按 `[marker-time]` 过滤；会先回放之前的日志
- `plugin-dev` 里的测试页面：`mt-conv`（标记转换）、`mt-drop`（删除线）、`mt-hover`（悬停预览，下方的 `[[date]]` 能复现 bug）、`mt-mention`（`@Name`）、`mt-exp`（冲突样本）、`mt-ro`（只读锁：页面 `true`，`ro parent > ro child(false) > ro grandchild(true)`，`ro other` 引用了 `mt-conv`）、`mt-complete`（`@提及`补全）。12-14 用 `import_edn` 建了用户标签 `user.class/Person` 和 7 个人：Holden、Jay、Jackson、Jason、Noah、Haina、苍老师；测试时又建出了 `Zed`、`Newbie`、`no`（都带 `#Person`）。
- 点击、双击用 `Input.dispatchMouseEvent`：双击要发两组 `mousePressed` / `mouseReleased`，第二组 `clickCount: 2`。块圆点右键：`.bullet-container` 上发 `button: 'right'`。
