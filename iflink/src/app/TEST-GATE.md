# 应用壳测试门禁（成员 B）

这份文件只回答一件事：**应用壳的自动检查怎么跑、跑多少、什么算过。**
它不替代 `docs/qa/` 里成员 E 的 `TEST-CHECKLIST.md`（那是全项目的人工验收清单）。

## 1. 一条命令

在仓库根目录执行：

```
node --test --experimental-test-isolation=none "src/app/**/*.test.js"
```

- 用 **glob** 而不是逐个列文件：以后再加 `*.test.js` 会自动纳入，不会出现「加了测试却没进门禁」。
- 必须带 `--experimental-test-isolation=none`：几个测试文件共用一个极简 DOM 桩，隔离模式下桩对不上。
- 必须带引号：PowerShell 会把 `**` 当通配符自己展开。

当前结果：**107 条全过**（2026-11-29）。

| 文件 | 条数 | 覆盖什么 |
|---|---|---|
| `components/parent-control-bar.test.js` | 14 | 只在 `awaiting-parent` 显示、长按 1.2 秒生效、不自动 `next()` |
| `mocks/mock-services.test.js` | 26 | 输入源/反馈/情景 mock、URL 开关、不碰摄像头 |
| `storage.test.js` | 33 | 四个 key、版本信封、坏数据/隐私模式兜底、白名单、30/20 条上限 |
| `pages.test.js` | 25 | 首页五入口、家长角三开关、记录页、专家页、小结、两个占位页、口径扫描 |
| `ui.test.js` | 9 | tokens 唯一、无外部资源、焦点环、正文字号、时长、输入框边框 |

自适应引擎不在这个 glob 里（它在 `src/shared/adaptive/`），单独跑：

```
node --test --experimental-test-isolation=none src/shared/adaptive/adaptive-engine.test.js
```

## 2. 与《本周开发收口计划》§11.1 的差异

计划里写的是两个文件、≥41 条：

```
node --test --experimental-test-isolation=none \
  src/app/components/parent-control-bar.test.js \
  src/app/mocks/mock-services.test.js
```

这条命令现在只有 **40 条**，差 1 条不到阈值（阈值来自更早的计数口径）。本模块自 2026-11-29 起改用上面的 glob 命令，**107 条 ≥ 41**，且不再需要手工维护文件清单。

> 迁移到 `package.json` / CI 时，把 gate 换成这一条即可。`.github/workflows/` 属成员 E，本模块不越界改。

## 3. 已知的门禁坑（已修，别改回去）

两个测试文件早期各自**整体替换** `globalThis.window`：

```js
globalThis.window = { ... };   // ❌ 会覆盖上一个文件装好的桩
```

同进程跑时，后加载的 `mock-services.test.js` 的桩没有 `requestAnimationFrame`，导致 `parent-control-bar.test.js` 的长按用例报
`TypeError: window.requestAnimationFrame is not a function`。

现在两个文件都改成**合并式**：

```js
globalThis.window = { ...(globalThis.window ?? {}), ... };   // ✅
```

新增测试文件请照这个写法，否则又会把别人的桩打掉。

## 4. 自动检查没覆盖的（必须人工）

这些**不是**「通过」，是**没跑**：

- ☐ `pnpm typecheck`：本分支没有 `package.json` / TypeScript
- ☐ `pnpm test`：同上，用 Node 内置 runner 代替
- ☐ `pnpm build`：同上，无构建工具
- ☐ `node tests/e2e/smoke.mjs`：需骨架并入
- ☐ 1024 / 1180 / 390 / 360 不溢出
- ☐ 焦点顺序、对比度 ≥4.5:1、焦点环 ≥3:1、触控不误触
- ☐ 刷新后设置还在、清除只清记录（逻辑已测，浏览器要再点一遍）
- ☐ 专家页横幅常驻、勾选前后提交行为、复制与导出 JSON
- ☐ 真机（平板横屏 / 手机竖屏）

## 5. 隐私相关的断言（自动侧）

`storage.test.js` 与 `pages.test.js` 里各有一条**反向**断言，专门防回归：

- 传 `childName` / `school` / `rawFrame` 进记录 → 存下来的对象里**只能有 6 个字段**；
- 专家页**找不到** `#expert-contact`，且没有任何 `联系方式` 字段标签。

再加功能时如果这两条红了，说明有人把身份信息放进了存储，先停下，别改测试。
