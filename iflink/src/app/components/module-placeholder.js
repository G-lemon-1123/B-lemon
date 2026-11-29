/**
 * 模块未接入时的占位页（知识问答 / 反馈演示）。
 *
 * 为什么要有这个东西：首页已经给了五个入口，但知识页归成员 C、反馈页归成员 E。
 * 空着一个白屏，演示时看起来像坏了；写一堆假控件（搜索框、播放按钮），
 * 又会让人以为「已经能用」。所以这里只做三件事：
 *   1. 说清这一页**将会**放什么（按计划里对方的交付物写，不夸大）；
 *   2. 说清**现在**有什么（通常是没有），并给出口；
 *   3. 说清**谁提供**，以及哪些事这一页永远不做（不发请求、不录音、不存关键词）。
 *
 * 纪律：
 *   - 不渲染任何假交互控件（输入框、播放键、开关）——占位就是占位；
 *   - 不写「诊断/治疗/治愈/临床验证」这类口径；
 *   - 内容一律标「草稿 / 待审核」，不宣称已审核；
 *   - 文案里的承诺必须能在计划里找到出处，不替别人许愿。
 */

import { el } from './dom.js';

/**
 * @typedef {object} ModulePlaceholderOptions
 * @property {string} id 路由 id，用于 `page--<id>` 类名
 * @property {string} title 页面标题
 * @property {string} lead 一句人话说明
 * @property {string} banner 顶部演示/未接入横幅
 * @property {string[]} upcoming 接入后会看到什么（每条一句）
 * @property {string} now 现在能做什么
 * @property {string} owner 由谁提供（写明成员，便于演示时回答「什么时候有」）
 * @property {Array<{label: string, path?: string, href?: string, variant?: 'primary' | 'ghost'}>} actions
 *   出口。给 `path` 走路由跳转；给 `href` 渲染成真链接（用于改 URL 开关，例如 `?cards=mock`）。
 * @property {string[]} [notes] 补充说明（隐私、边界）
 */

/**
 * 建一个占位页。
 *
 * @param {ModulePlaceholderOptions} options
 * @param {(path: string) => void} navigate
 * @returns {HTMLElement}
 */
export function createModulePlaceholder(options, navigate) {
  const actions = options.actions.map((action) => {
    const className = `btn btn--${action.variant ?? 'ghost'} btn--large`;

    // URL 开关这类「换地址」的出口用真链接：不依赖 JS、可右键新开、键盘直接回车。
    if (typeof action.href === 'string') {
      return el('a', { className, href: action.href, text: action.label });
    }

    return el('button', {
      className,
      type: 'button',
      text: action.label,
      onClick: () => navigate(action.path ?? '/home'),
    });
  });

  return el('section', { className: `page page--${options.id}` }, [
    el('h2', { className: 'page__heading', text: options.title }),
    el('p', { className: 'page__lead', text: options.lead }),

    el('p', { className: 'banner banner--demo', text: options.banner }),

    el('h3', { className: 'section__title', text: '接入后会看到' }),
    el(
      'ul',
      { className: 'list-plain' },
      options.upcoming.map((text) => el('li', { text })),
    ),

    el('p', { className: 'page__note', text: options.now }),

    el('div', { className: 'page__actions page__actions--wrap' }, actions),

    el('p', { className: 'page__note', text: options.owner }),

    ...(options.notes ?? []).map((text) => el('p', { className: 'page__note', text })),
  ]);
}
