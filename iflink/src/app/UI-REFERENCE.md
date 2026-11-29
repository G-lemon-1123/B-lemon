# UI 参考来源与规则（成员 B）

这份文档回答三件事：**我们参考了谁、拿了什么、没拿什么**；**这套 tokens 是什么**；
**以后加页面要守哪些规则**。它对应《本周开发收口计划》§9.1 / §9.3 / §9.4 / §9.5 / §9.7 与附录 B。

> 位置说明：计划原本要求放 `docs/qa/UI-REFERENCE.md`。`docs/` 不在成员 B 的可改目录
> （AI-GUIDE-02 §1.3），经负责人同意后落在 `src/app/` 下，内容不变。整合时如需移动，
> 直接 `git mv` 即可，文内没有相对链接依赖。

## 1. 参考来源与许可证

| 来源 | 地址 | 许可证 | 我们借鉴什么 | 我们不借鉴什么 |
|---|---|---|---|---|
| GOV.UK Design System | design-system.service.gov.uk | 代码 MIT；文档 OGL v3.0 | 一步一页、步骤条、表单 label/hint/error、错误摘要、清晰焦点态 | 政府品牌、衬线字体、密集表格、Logo |
| U.S. Web Design System | designsystem.digital.gov | 公共领域 / CC0 | 8px 间距网格、卡片、流程列表、响应式栅格、可访问表单 | 联邦横幅、复杂导航、重阴影 |
| Open Props | open-props.style | MIT（页面标注 v1.7.23） | token 命名法、字号/间距/圆角/阴影的阶梯 | 整包引入、CDN、全量变量 |
| W3C COGA | w3.org/TR/coga-usable | W3C Document License | 清晰语言、固定导航、无时间压力、破坏性操作二次确认 | 当医疗/诊断依据 |

### 1.1 许可证规则（硬约束）

- 只使用 **MIT / Apache / OGL / 公共领域 / CC0** 这类可商用许可的代码与素材。
- **不引入** GPL / AGPL / CC BY-NC 的代码或素材。
- 不复制品牌 Logo、插画、字体、整页 HTML/CSS；只取布局、交互与无障碍规则。
- 如复制小段 CSS/组件，在文件头写清来源、许可证、修改说明，不删除原版权声明。
- **不通过 CDN 加载任何 UI 资源**；构建产物不得出现第三方 UI 域名。
- 不确定许可证时不用；需要时问指导老师/法务。

### 1.2 本项目的实际引用状态

**当前为零代码复制。** 四份参考都只读了文档与规范，tokens 数值由本项目自己拟定并实测
（见 [UI-AUDIT.md](UI-AUDIT.md)），`demo/shell.html` 里没有一行来自上述项目的代码。
因此本仓库目前不需要为它们添加 LICENSE 声明文件。

以后若真的复制片段，按 §9.7 在文件头写：

```css
/* 来源：<项目名> <URL>
   许可证：<MIT / OGL / CC0>
   修改：<改了什么，为什么> */
```

## 2. 这套 tokens 是什么

唯一真源：[demo/shell.html](../demo/shell.html) 的 `:root`（全文件只有一个 `:root`）。

| 组 | 变量 | 值 | 用途 |
|---|---|---|---|
| 底色 | `--color-bg` | `#f7f4ee` | 页面暖白 |
| | `--color-surface` | `#ffffff` | 卡片/面板 |
| | `--color-surface-soft` | `#fbf9f5` | 次级填充 |
| 文字 | `--color-ink` | `#243437` | 正文/标题 |
| | `--color-muted` | `#5e6b6e` | 次要说明 |
| 主色 | `--color-primary` | `#2f5d57` | 主按钮、主标题 |
| | `--color-primary-strong` | `#244a45` | 按下/悬停 |
| | `--color-primary-soft` | `#e8f0ed` | 浅色块 |
| | `--color-on-primary` | `#ffffff` | 主色上的文字 |
| 语义 | `--color-accent` | `#d98e73` | 珊瑚强调、选中态（**仅装饰，不当文字**） |
| | `--color-success` | `#6e9b7c` | 星星/成功边框（图形） |
| | `--color-success-ink` | `#4a7a5c` | 成功**文字**（`--color-success` 当文字只有 3.16:1） |
| | `--color-parent` | `#5b6b8c` | 家长区标签/边框 |
| | `--color-focus` | `#1f6fe0` | 键盘焦点环 |
| 线 | `--color-border` | `#ded8ce` | 分隔线（装饰，不承担控件边界） |
| | `--color-line-strong` | `#cec7bb` | 装饰性强边 |
| | `--color-line-input` | `#8c8779` | 输入框边框（控件边界，需 ≥3:1） |
| 字号 | `--text-body` | `clamp(17px, 1.1vw + 13px, 19px)` | 正文 |
| | `--text-child` | `clamp(20px, 1.6vw + 14px, 26px)` | 儿童提示 |
| | `--text-title` | `clamp(28px, 2.2vw + 18px, 36px)` | 页面标题 |
| 圆角 | `--radius-sm/md/lg` | 12 / 18 / 24px | 标签 / 卡片 / 面板 |
| 间距 | `--space-1..7` | 4/8/12/16/24/32/48px | 阶梯 |
| 阴影 | `--shadow-1/2` | 两级轻投影 | 卡片 / 浮层 |
| 动效 | `--duration-fast/base/slow` | 120 / 180 / 240ms | 只允许这三个值（状态过渡） |
| | `--duration-ambient` | 1600ms | 唯一的环境型动画（加载转圈），减少动态时整体关掉 |

旧变量名（`--bg`、`--ink`、`--primary`、`--line` 等）保留为**别名**，指向新 token，
所以老 CSS 一行未改。新代码请只用 `--color-*` / `--text-*` / `--space-*` / `--radius-*` / `--shadow-*` / `--duration-*`。

## 3. 规则清单（加页面时照做）

1. **一屏一个主操作**；次要动作用 `btn--ghost`。
2. 家长区一律用蓝灰（`--color-parent`）+ 细边，与孩子区区分。
3. **不用红叉表示选错**；用「更合适的选择」+ 珊瑚强调。
4. 正文 ≥16px；主要按钮 ≥56px；顶部栏与表单控件 ≥48px。
5. 焦点环 3px + 2px offset，颜色用 `--color-focus`，并带页面色 halo
   （主色按钮上蓝环与主色只有 1.56:1，halo 是必需的，不是装饰）。
6. 动画状态过渡只用 120 / 180 / 240ms；环境型动画（仅加载转圈）用 `--duration-ambient`；
   `prefers-reduced-motion: reduce` 与家长角「减少动态」两套都要关。
7. 只用系统字体（全文件只有一处 `font-family` 声明）。
8. 不加 npm 依赖、不用 CDN、不整包搬 UI 库。
9. **不改业务 DOM/类名**：现有测试依赖 `.tile`、`.settings__row`、`.toggle`、`.btn`、`.longpress` 等，
   先加样式、再小步调结构。
10. 表单必须有 label + hint + error + 成功提示，键盘可完成。

## 4. 组件清单

| 组件 | 用在哪 | 要求 | 落在哪 |
|---|---|---|---|
| 顶部栏 | 全站 | 返回/标题/休息/静音；48px；焦点可见 | `components/topbar.js` + `shell.html` |
| 页面头 | 全站 | kicker + 标题 + 一句说明 | `page__heading` / `page__lead` |
| Tile | 首页五个入口 | 三组；2 列/1 列响应式；标签 + 一句人话 | `routes.js` + `.tiles__group` |
| 卡片 | 情景/知识 | 统一圆角、边框、阴影 | `.tile` / `.record` |
| 答案卡 | 情景 | 最小 120px；拖拽/选中/更合适态清晰 | 成员 C/负责人，壳只给 token |
| 家长条 | 情景 | 蓝灰家长色；长按 1.2 秒；不遮星星/解释 | `components/parent-control-bar.js` |
| 步骤条 | 情景 | 「看情景 → 选卡 → 家长确认」，首次出现后弱化 | 负责人接 |
| 表单件 | 知识/专家 | label + hint + input + error + help；48px | `.form` / `.field` / `.input` |
| 提示与状态 | 全站 | 信息/演示版/待审核；空/错/载入给一句人话 + 一个出口 | `.banner` / `.empty` / `.form__status` |
| 未接入占位页 | `/knowledge`、`/feedback` | 三段式：接入后会看到 / 现在有什么 / 谁提供；**不渲染假控件** | `components/module-placeholder.js` + `.list-plain` |

## 5. 接入规则

- **iframe 页**（情绪/手势/反馈）：计划归整合负责人统一外框、返回栏、标题、背景色；
  壳内部先改 token，不改别人的内部结构。
- **知识页**：向成员 C 提供卡片/搜索框/空结果组件样式类（`tile` / `input` / `empty`）。
- **情景页**：向负责人提供步骤条与家长条样式类。
- **新页面**：先在 `:root` 里找现成 token；找不到再加，且要同步补进本文件 §2 与 UI-AUDIT 的实测表。

## 6. 与计划的差异（写下来，避免以后被当成漏做）

| 计划要求 | 实际做法 | 原因 |
|---|---|---|
| `src/shared/design/tokens.css` | tokens 留在 `demo/shell.html` 的 `:root` | `src/shared/design/` 不在成员 B 可改目录；负责人已同意按当前方案走 |
| `before/after` 各 5 张以上截图 | **未产出** | 本机沙箱起不了无头浏览器（mojo/crashpad 被拒）；如实标注，用实测数值代替 |
| iframe 外框统一 | 未做 | 属整合负责人范围 |
| 摄像头预览开关 | 未做 | 计划 §5.2 只要求「声音、语音、减少动态」三个 |
