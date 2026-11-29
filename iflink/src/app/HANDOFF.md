# 应用壳模块交接单

按 `docs/HANDOFF-TEMPLATE.md` 填写。不包含儿童姓名、照片、联系方式或真实试用数据。

## 基本信息

| 项目 | 内容 |
|---|---|
| 模块 | 应用壳（页面壳、家长流程、设置、本地存储、练习记录、专家留言、首页、UI 基础件） |
| 负责人 | 成员 B |
| 分支 | `feat/shell`（本工作副本当前在 `main`，见 §7） |
| Demo 地址 | `/demo/shell.html`（本地 `http://127.0.0.1:8000/demo/shell.html`） |
| 交付日期 | 2026-11-24 首版；2026-11-29 收口（包 1–5） |
| 当前状态 | 数据层与页面已落地、逻辑测试全绿；**浏览器视觉与真机验收待负责人**（未写成「已通过」） |

> ⚠️ **合并前置条件（P0，别跳过）**
>
> 本工作副本**只有 `main`**，本地没有 `integration`，也没有 `origin/integration` 引用
> （`git branch -a` 只有 `main` 与 `remotes/origin/main`）。因此：
>
> 1. 先 `git fetch origin integration`，确认远端确实有这个分支（没有就找整合负责人建，**不要自造 baseline**）；
> 2. 基于 `origin/integration` 建工作分支（`feat/shell`，或计划 §10.1 的 `feat/closeout-*`）；
> 3. 首次推送后与 integration 同步：**一律 `git merge origin/integration`，不用 rebase**（团队新规：不改写已推送历史，也就不需要 force push）；
> 4. **禁止直接提交或推送到 `main`**（GIT-WORKFLOW §6、计划 §10.4）。
>
> 迁移用 `git stash push -u -- iflink/src/app iflink/demo/shell.html`（**带路径**，否则根目录的
> `应用壳B.zip` 会被一起 stash），切分支后再 `stash pop`。

## 1. 已完成

### 1.1 收口新增（2026-11-29，计划 §5.1–§5.4）

- **本地存储（阻塞项，已先落）**：`src/app/storage.js` 只有四个版本化 key，全部带信封 `{v:1,data}`：
  `xiaobu.settings.v1` / `xiaobu.progress.v1` / `xiaobu.records.v1` / `xiaobu.expert.v1`。
  读失败、坏 JSON、版本不符、写满、隐私模式、无 `window` 一律**退内存不崩**，并用 `onStorageIssue` 给一句人话提示（每会话只提示一次）。
- **白名单**：身份字段不是「过滤掉」，是「没有这条路」——`records` 只认 6 个字段，`expert` 只认 6 个字段，多传的姓名/学校/备注/原始画面直接进不来。
- **设置持久化**：`settings.js` 改为落盘（表情开关、单次情景数量、支持等级、静音、语音、减少动态），刷新后保留；坏值回默认，越界值丢弃。
- **静音只有一个真源**：顶栏与家长角读写 `settings.muted`，刷新后两端一致（计划 §5.2）。
- **家长角**：补「声音 / 语音 / 减少动态」三个开关；「练习记录」区加「查看练习记录」「预约或留言」入口；清除仍是二次确认，只清进度、不动设置。
  隐私说明**已改口径**：从「只存在内存、刷新会恢复默认」改为「只存在这台设备的浏览器里，不上传、不同步、不算云端保存」——落盘后旧文案就是假话，必须同步改。
- **`/records`**：最近 30 条（超出丢最旧）；显示日期、情景、一次选对/选了另一个、是否用提示、星星；「复制给治疗师」只复制文字摘要（不含身份信息）并给成功/失败提示；清除二次确认。
- **`/expert`**：顶部固定「演示版：只在本机保存，不会发送给治疗师」；昵称可选（提示不要填孩子姓名）、主题、期望时间（只能选未来 7 天）、留言 ≤300 字；提交前必须勾选「我知道这是演示版」；保存 / 复制 / 导出 JSON；零网络请求。
- **首页**：改为 3 组 5 入口（练一练 / 问一问 / 看看效果），去掉「手势演示」独立入口；家长角仍只从主页长按 2 秒进入。
- **`/summary`**：接真实完成数与星星，不出现「得分/能力值」；空状态给「再玩一次」出口。
- **UI tokens**：`demo/shell.html` 的 `:root` 收敛为计划 §9.3 的一套 tokens（`--color-*` / `--text-*` / `--space-*` / `--radius-*` / `--shadow-*` / `--duration-*`），旧变量名保留为别名，老 CSS 一行未改；新增 `.reduce-motion` 与 `prefers-reduced-motion` 两套减少动态规则。
- **`?cards=real` 的整合开关也有正经文案了**：以前切过去只有一句「还没有接上」，演示时容易被当成故障。现在说明「这是整合开关切到了还没并入的模块」、写明模块归成员 C、并给一个**真链接**「用演示版继续（`?cards=mock#/scenario`）」——是真地址跳转，不是假按钮，右键、键盘都能用。同时断言：真实模块模式下**不渲染任何 mock 答案卡与开发控件**。
- **占位页静态文案**（`/knowledge`、`/feedback`）：不再是一句「还没接上」的空态，改为共享组件 [module-placeholder.js](src/app/components/module-placeholder.js) 渲染的三段式页面——「接入后会看到什么（按计划里 C/E 的交付写）／现在有什么／谁提供」，加顶部演示横幅、两个出口、以及「这一页永远不做的事」（不存关键词、不申请麦克风）。**刻意不渲染任何假控件**（没有搜索框、没有播放键），并有一条测试盯着 `input/select/textarea` 数量为 0。
- **UI 审计（实测，不是估）**：WCAG 公式算了 19 组对比度，修复前 4 组不达标，修后全过。修了：① 焦点环原来用主色（落在主色按钮上 1.00:1，等于没有）→ 改用 `--color-focus` + 2px offset + 页面色 halo（4.76 / 7.44）；② 成功色当文字 3.16:1 → 新增 `--color-success-ink`（4.97）；③ 旧浅灰文字 3.93:1 → `#666c73`（5.31）；④ 输入框边框 1.68:1 → 新增 `--color-line-input`（3.59）。另有：正文级字号 29 处提到 16px（<16px 从 36 降到 7，剩下的都是徽章/代码/开发日志）、顶部栏与开关 44→48px、`:root` 外硬编码颜色清零、非标准时长收到 120/180ms。
- **UI 文档**：[UI-REFERENCE.md](UI-REFERENCE.md)（参考来源/许可证/规则/组件清单）、[UI-AUDIT.md](UI-AUDIT.md)（19 组实测 + 修复记录 + 未做项）。
- **次要清理**：`demo/shell.html` 的启动提示不再用 `innerHTML`，改为 `createElement` + `textContent`，与 `dom.js` 的安全约定一致。

### 1.2 首版已有（2026-11-24）

- 页面壳与路由：欢迎、家长说明、主页、情景练习、情绪镜子（占位）、小结、家长角、休息页；顶部栏统一提供返回/休息/静音。
- 首次进入流程按 PRD §5.1：欢迎 →「开始」→ 家长说明 → 主页，不跳过知情说明。
- 家长说明页写清六件事；拒绝/失败时显示温和提示并保留鼠标出口。
- **应用壳自身不调用摄像头**：全目录无 `getUserMedia` / `mediaDevices`（仅有注释提到「不调用」）；摄像头只可能由手势/情绪模块在用户点击后申请。
- 自适应引擎 `src/shared/adaptive/`：严格按合同 §6 实现；家长锁定后只记录不改等级。
- 家长控制条：只在 `awaiting-parent` 显示，「下一步」长按 1.2 秒生效，**绝不自动 next()**。
- mock 组合：`MockInputSource` / `MockFeedbackService` / `MockScenarioGame`（10 个演示情景）。
- 开发控件受 URL 开关控制：`?cards=real` 时全部隐藏。

### 1.3 存储 schema（v1，字段与上限）

实现：`src/app/storage.js`（唯一入口）→ 领域模块 `settings.js` / `records.js` / `expert.js`。
**信封统一为 `{v: 1, data: ...}`**，`STORAGE_VERSION = 1`；结构一变就 +1，读到旧版本直接回默认值，不迁移、不猜。

| key | 字段（白名单，多一个都进不来） | 上限 / 规则 |
|---|---|---|
| `xiaobu.settings.v1` | `expressions{happy,surprised,sad,angry}`、`maxScenarios`、`supportLevel`、`muted`、`voice`、`reducedMotion` | 只存设置；`maxScenarios ∈ {3,4,5}`；`supportLevel ∈ {'auto',0,1,2}`；非法值回默认 |
| `xiaobu.progress.v1` | `stars`、`completedScenarios`、`expressionCards`、`sessions`、`lastUsedDate` | 只存计数与**日期**（`YYYY-MM-DD`），不存时间戳；负数/小数回 0 |
| `xiaobu.records.v1` | `date`、`scenarioId`、`title`、`correct`、`hintUsed`、`stars` | 最近 **30** 条，超出丢最旧；标题截 24 字、id 截 40 字 |
| `xiaobu.expert.v1` | `nickname?`、`topic`、`preferredDate`、`message`、`summary?`、`createdAt` | 最多 **20** 条；留言 ≤300 字；期望时间限未来 **7** 天；**不存联系方式** |

三条行为约定（`storage.test.js` 33 条盯着）：

1. **兜底不崩**：读失败、坏 JSON、版本不符、写满、隐私模式、无 `window` → 退内存继续可用，只提示一次。
2. **只存允许字段**：传 `childName` / `school` / `rawFrame` 进记录，落盘对象仍只有 6 个字段。
3. **只清该清的**：`clearProgress()` 只写 `progress`；`clearRecords()` 只删 `records`；两者都不动 `settings`。

### 1.4 tokens 与 UI 文档的落点

- **新 token 全部写在 `demo/shell.html` 的 `:root`**（全文件唯一一处），旧变量名保留为别名，老 CSS 一行未改。
- **没有创建、也没有修改 `src/shared/design/tokens.css`** —— 该路径不在成员 B 的可改目录（AI-GUIDE-02 §1.3），
  这轮按负责人「按当前方案走」的决定，只把 token 收敛在 `demo/shell.html`。
- UI 文档路径：**[UI-REFERENCE.md](UI-REFERENCE.md)**（参考来源/许可证/tokens/规则/组件清单）、
  **[UI-AUDIT.md](UI-AUDIT.md)**（19 组实测对比度 + 修复记录 + 未做项）。
  原计划要求放 `docs/qa/`，`docs/` 不在可改目录，经负责人同意落在 `src/app/`。
- 门禁说明：**[TEST-GATE.md](TEST-GATE.md)**（一条 glob 命令、逐文件条数、自动检查没覆盖什么）。

### 1.5 三个占位页都走同一个组件

`src/app/components/module-placeholder.js`（三段式：接入后会看到 / 现在有什么 / 谁提供）。
统一特征：顶部 `banner--demo`、两个出口、**不渲染任何假控件**（无输入框、无播放键）。

| 页面 | 触发条件 | 文案要点 | 出口 |
|---|---|---|---|
| `/knowledge` | 默认（成员 C 未接入） | 条目数由 C 定稿（计划 12 条，砍功能时最低保 8 条，所以占位页不写死数字）、搜索不发请求、全部「待审核」 | 去情景练习 / 回主页 |
| `/feedback` | 默认（成员 E 未接入） | 五种音效、同步字幕、150–250ms、不申请麦克风 | 去情景练习 / 回主页 |
| `/scenario?cards=real` | URL 开关 | 说明这是整合开关不是故障、归成员 C、开发控件会隐藏 | **「用演示版继续」真链接**（`?cards=mock#/scenario`）/ 回主页 |

## 2. 未完成 / 没做

- ☐ **情绪镜子页仍是占位**：等成员 D 的 `EmotionSource`。
- ☐ **知识问答 / 反馈演示仍是占位页**：文案已写实（说明会有什么、现在没有、谁提供、不做什么），但页面本体要等成员 C / E。整合时把 `/knowledge`、`/feedback` 两个路由的 render 换成她们的视图即可，首页入口与样式不用动。
- ☐ **情景练习用的是应用壳自建的 mock 状态机**，不是成员 C 的 `src/modules/cards/`；整合时用 `?cards=real`。
- ☐ **浏览器视觉验收、1024/1180/390/360 不溢出、焦点顺序、对比度**：本机无可用浏览器（见 §6），需负责人按附录 A 逐项点。
- ☐ **平板/手机真机**：未测，不做任何「已达标」声明。
- ☐ **tokens 落点（已决策：按当前方案）**：计划 §9.2 要求 `src/shared/design/tokens.css` + `src/app/shell.css`，但我的可改目录（AI-GUIDE-02 §1.3）不含 `src/shared/design/`。**结论：不新建 shared 文件，tokens 就收敛在 `demo/shell.html` 的 `:root`**；旧变量名做别名，老 CSS 一行未改。整合时若主应用要独立 `shell.css`，由负责人决定拆分，我不先动。
- ☐ **摄像头预览开关**：计划 §5.2 只要求「声音、语音、减少动态」三个，本轮照计划做；AI-GUIDE-02 §6.1 提到的「摄像头预览」按计划口径未做。

## 3. 怎么运行

本分支**没有 `package.json` / vite**（骨架提交尚未并入），因此不能用 `pnpm dev`：

```
# 在仓库根目录执行
python -m http.server 8000
```

然后打开 `http://127.0.0.1:8000/demo/shell.html`。

注意：
- 不能直接双击 HTML：ES 模块在 `file://` 下会被 CORS 拦掉；`demo/shell.html` 内置了中文提示与三条启动命令。
- 可用 URL 参数：`?cards=real|mock`、`?debug=1`、`?input=pointer|gesture`、`?emotion=real|mock`、`?bot=1`。
- 路由用 hash：`#/home`、`#/records`、`#/expert`、`#/parent`、`#/summary`、`#/knowledge`、`#/feedback`。

## 4. 怎么整合进主应用

- 入口：`src/app/main.js` 导出 `createApp({ root })`；`demo/shell.html` 用 `<script type="module" src="../src/app/main.js">` 加载。
- 需要注入的依赖（`AppDependencies`）目前由页面各自取单例：`InputSource`、`ScenarioGame`、`FeedbackService`、`AdaptiveEngine`、`EmotionSource`（未接）。
- 需要替换的 mock：`MockScenarioGame` → 成员 C；`MockFeedbackService` → 成员 E；`MockInputSource` → 真实手势（或保留 `PointerInputSource` 兜底）。
- 需要整合负责人手动改的配置：**有**。本分支没有 `package.json` / `tsconfig.json` / `vite.config.ts`。
- 存储层是独立文件 `src/app/storage.js`，不依赖任何模块；把 key 前缀换掉即可与主应用共存。

## 5. 接口变更

☑ 没有改 `docs/CONTRACTS.md` 的字段

☐ 改了

说明：
- 全程未修改 `src/shared/contracts.ts`（本分支不存在该文件），也未改 `docs/CONTRACTS.md`。
- 本轮新增的都是**壳内部**模块（`storage.js` / `records.js` / `expert.js`），不对外暴露合同字段。
- mock 上的非合同胶水方法（`setOptionsBand`、`pickOption`、`pressKey`、`setCursor`）仍只在演示与测试里用。

## 6. 测试结果

自动检查（本分支没有 `package.json`，`pnpm typecheck/test/build` 仍**未执行**，不是通过，是没跑）：

| 测试 | 结果 | 备注 |
|---|---|---|
| `pnpm typecheck` | **未执行** | 无 `package.json` / TypeScript / 构建工具 |
| `pnpm test` | **未执行** | 同上；改用 Node 内置 runner |
| `pnpm build` | **未执行** | 同上 |
| 壳测试门禁（glob 一条命令） | **通过 107 条** | `node --test --experimental-test-isolation=none "src/app/**/*.test.js"`，见 [TEST-GATE.md](TEST-GATE.md) |
| 存储层 | **通过 33 条** | 四个 key、版本信封、兜底、白名单、上限 |
| 页面渲染 | **通过 25 条** | 五入口、三开关、记录页、专家页、小结、两个占位页、口径 |
| UI 静态审计 | **通过 9 条** | tokens 唯一、无外链、焦点环、正文字号、时长、输入框边框 |
| 再加自适应引擎（六个文件同进程） | **通过 138 条** | 107 + 31 |
| UI 对比度实算 | **19/19 达标** | 见 [UI-AUDIT.md](UI-AUDIT.md) §2（修复前 4 组不达标） |
| 违规 API 扫描 | 通过 | `src/app` 与 `demo` 下无 `getUserMedia`/`mediaDevices`/`fetch(`/`XMLHttpRequest`/`innerHTML`/`eval`/`indexedDB`/`document.cookie`/`sessionStorage` 的真实调用（仅注释里出现「不调用」字样）；`localStorage` 只在 `storage.js` 里被调用 |
| 外部资源扫描 | 通过 | `demo/shell.html` 无任何 `src`/`href` 指向 http(s)，`<style>` 标签配对 |
| 浏览器人工验收 | **未做** | headless Edge 在 DSH 沙箱下无法启动（mojo/crashpad 被拒），见 §7 |

**门禁口径已切换（2026-11-29，负责人已确认「加上」）**：

```
# 现在只用这一条（glob，新增测试自动纳入）→ 107 条
node --test --experimental-test-isolation=none "src/app/**/*.test.js"
```

- 原来两个文件的命令只有 40 条，差 1 条不到 ≥41；改成 glob 后 107 条，且不用再手工维护清单。
- 详细说明、逐文件分布、以及「自动检查没覆盖什么」见 [TEST-GATE.md](TEST-GATE.md)。
- `.github/workflows/` 属成员 E，本模块**不越界修改**；迁移到 CI 时把 gate 换成上面这一条即可。

> 顺带修好一个**既有**门禁 bug：两个壳测试文件各自整体替换 `globalThis.window`，用 `--experimental-test-isolation=none` 同进程跑时互相覆盖，`mock-services.test.js` 的桩没有 `requestAnimationFrame`，导致 `parent-control-bar.test.js` 的长按用例报 `window.requestAnimationFrame is not a function`。已改为合并式桩（`...(globalThis.window ?? {})`），未放宽任何断言。

## 7. 已知问题

| 问题 | 影响 | 临时处理 | 计划修吗 |
|---|---|---|---|
| 工作副本在 `main`（2 个提交），不是计划里的 `integration` fb9de4f | 门禁命令与合并顺序无法原地执行 | 所有改动都在 `src/app/` 与 `demo/shell.html`，可直接 cherry-pick / 合并 | 等负责人给 integration 分支或骨架 |
| tokens 只落在 `demo/shell.html` | 计划要 `src/shared/design/tokens.css`，不在我可改目录 | **已决策按当前方案走**：tokens 收敛在 `:root`，旧名做别名；要拆文件由负责人定 | 整合时决定 |
| 情绪页占位 | 演示时这一页只有说明文字 | 页面上写着「位置已留好」 | 等成员 D |
| `/knowledge`、`/feedback` 仍是占位页 | 首页 5 个入口里有 2 个进不去真页面 | 文案已写实（三段式 + 演示横幅 + 两个出口），不放假控件 | 整合时换 render，入口与样式不动 |
| 专家页没有「联系方式」输入框 | 与计划 §5.3 的字面字段清单不完全一致 | **已决策：不提供，严格按隐私红线**（§5.1「不存联系方式」）。页面上写明「为什么没有这一栏」，并有一条测试反向盯住 `#expert-contact` 不存在 | 不再补；若将来要补，先解决「收了不存」的矛盾 |
| headless 浏览器在本机沙箱起不来 | 无法自动截图 / 自动点 | 只用 Node 逻辑测试 + 结构断言 | 人工验收 |
| `?emotion=real` 仍是裸空态 | 与 `?cards=real` 的新文案不一致，演示时略突兀 | 本轮只按要求处理 `cards=real`；情绪页归成员 D，等她的模块到位再统一 | 待定（可用同一组件一行改造） |
| 焦点移入 `main` 用 `tabindex=-1` | 读屏会读到整块主区域 | 保留 | 人工复核后决定 |

## 8. AI 使用与审核

| 项目 | 内容 |
|---|---|
| 使用了哪些 DSH 任务 | AI-GUIDE-02 任务一~五（已）+ 本周收口计划 PART 05（本次） |
| AI 生成的代码/文案 | `src/app/` 全部、`demo/shell.html`、`src/shared/adaptive/` 全部、`src/app/mocks/` 全部 |
| 谁做了人工检查 | **待负责人填写** |
| 检查了什么 | 待填：刷新后设置还在、清除只清记录、五入口分组、专家页横幅、390px 不溢出 |
| 结论 | **待人工验收**（不写「通过」） |
| 对应 `AI-REVIEW-LOG.md` 行 | 2026-11-24 应用壳五行；2026-11-29 收口待补 |

> 纪律提醒：DSH 自检通过 ≠ 人工验收通过。本单没有把未发生的浏览器检查写成「已通过」。

## 9. 截图 / 录屏

**本机做不出来，如实标注**：headless Edge 在 DSH 沙箱下起不来（`crashpad`/`mojo` 被拒，
`platform_channel.cc Check failed`），所以计划 §9.6 要的 before/after 截图**没有产出**，
也没有用占位图凑数。替代证据是 [UI-AUDIT.md](UI-AUDIT.md) §2 的 19 组**实算对比度**
（修复前后各一列）与 `ui.test.js` 的 9 条静态断言。

等能开浏览器时按这个顺序补（每项拍 before/after）：

- ☐ 桌面：首页五入口分组
- ☐ 桌面：家长角（含声音/语音/减少动态三开关）
- ☐ 桌面：练习记录页（有记录 / 空态）
- ☐ 桌面：专家留言页（含顶部演示横幅与必选勾选）
- ☐ 平板 1024 与 1180：首页 / 情景页
- ☐ 手机 390 与 360：首页 / 专家页表单
- ☐ 键盘焦点态：主色按钮、输入框
- ☐ 减少动态开启前后

（截图请勿包含儿童正脸、姓名、学校、住址；用成人或合成画面测试。）

## 10. 给整合负责人的一句话

「存储 schema 已冻结（四个 `xiaobu.*.v1`，带版本信封与内存兜底），记录页/专家页/首页五入口/小结都接上了真实数据，**门禁 107 条全绿**（算上自适应 138 条），UI 对比度 19 组实算全达标。**入库顺序请把我排第一**（计划 §10.2），因为 C/D/E 的页面都要消费这套 tokens 和卡片组件。三件事已有结论、不必再等我：① tokens 按当前方案留在 `demo/shell.html` 的 `:root`，要拆 `shell.css` 由你定；② 门禁已切成 glob 一条命令（107 条），`.github/workflows/` 是 E 的目录，我没动，你让 E 把 gate 换掉即可；③ 专家页按隐私红线**不提供联系方式输入框**，并有测试反向盯住。唯一还欠的是**人工验收与截图**：浏览器与真机在这台机器上跑不了（见 §7、§9）。」

## 11. 待办清单（本 PR 未完成，如实列出）

| # | 待办 | 为什么没做 | 谁来补 |
|---|---|---|---|
| 1 | **headless Edge 截图缺失**（计划 §9.6 要 before/after 各 ≥5 张） | 本机沙箱起不来无头浏览器（`crashpad`/`mojo` 被拒，`platform_channel.cc Check failed`），只出了用例清单，**没有用占位图凑数** | 有浏览器的机器 / 整合负责人 |
| 2 | **7 处 <16px 字号的证据待补** | 已逐条判断为「非正文」，但需要真机截图证明它们不承担唯一信息：`.boot-notice code`(14) / `.parentbar__badge`(14) / `.scenario-meta__chip`(14) / `.captionbar__label`(13) / `.scenario-devhint`(14) / `.scenario-devlog__title`(14) / `.scenario-devlog__list`(13) | 成员 B（有截图条件时）+ 成员 E 审计 |
| 3 | **`?emotion=real` 本次不动** | 情绪页归成员 D，且她不读 flags；本轮只按要求处理 `?cards=real` | 成员 D 接入后，用同一组件一行改造 |
| 4 | 真机 1024 / 1180 / 390 / 360 未测 | 无真机、无浏览器 | 成员 E + 负责人 |
| 5 | iframe 三页（情绪/手势/反馈）外框统一 | 归整合负责人 | 负责人 |
| 6 | `pnpm typecheck` / `pnpm build` 未执行 | 仓库无 `package.json`（骨架未并入），不是通过，是没跑 | 并入骨架后由负责人跑 |
| 7 | **本地分支基线问题（P0）** | 该副本只有 `main`，本地与远端均无 `integration` 引用；凭据缺失时 `git fetch` 会报 `SEC_E_NO_CREDENTIALS` | **首次推送后与 integration 同步用 `merge`，不用 `rebase`**；**禁止直接提交/推送到 `main`，禁止 force push** | 负责人提供 integration / 凭据；成员 B 执行迁移 |

## 12. 负责人签字

| 项目 | 内容 |
|---|---|
| 负责人 | 待签 |
| 日期 | 待填 |
| 我确认没有提交儿童个人数据 | 是 |
| 我确认退出后摄像头会停止 | 不适用（应用壳不拥有摄像头） |
| 我确认没有外部网络请求 | 是（静态扫描确认，建议人工在 DevTools 复核） |
