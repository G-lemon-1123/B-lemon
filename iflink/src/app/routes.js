/**
 * 路由表：欢迎/首次说明、主页、情景练习、情绪镜子、知识问答、专家留言、反馈演示、
 * 小结、练习记录、家长角、休息页。
 *
 * 依据《本周开发收口计划》§5.4：首页改为 3 组 5 入口，去掉「手势演示」独立入口；
 * 家长角仍只从主页长按 2 秒进入。
 *
 * 边界：知识问答页归成员 C、情绪页归成员 D、反馈页归成员 E。本文件里对应的
 * 路由只放占位骨架，整合时替换成她们的真实页面；壳不实现别人的逻辑。
 */

import { el } from './components/dom.js';
import { createEmptyState } from './components/states.js';
import { createConsentView } from './components/consent.js';
import { createLongPressButton } from './components/long-press.js';
import { createParentCornerView, resetClearConfirm } from './components/parent-corner.js';
import { createRecordsView, resetRecordsClearConfirm } from './components/records-page.js';
import { createExpertView } from './components/expert-page.js';
import { createScenarioPageView } from './components/scenario-page.js';
import { createModulePlaceholder } from './components/module-placeholder.js';
import { getProgress } from './settings.js';

/** 家长角长按时长：约 2 秒（AI-GUIDE-02 §6.1），防止孩子误触。 */
const PARENT_HOLD_MS = 2000;

/**
 * 生成一个占位页面：说明这一页将来放什么，以及现在还不能做什么。
 *
 * @param {object} options
 * @param {string} options.heading
 * @param {string} options.body
 * @param {string} options.todo 后续任务里要补的东西
 * @param {Array<{label: string, path: string}>} [options.links]
 * @param {(path: string) => void} options.navigate
 * @returns {HTMLElement}
 */
function placeholder(options) {
  return el('section', { className: 'page' }, [
    el('h2', { className: 'page__heading', text: options.heading }),
    el('p', { className: 'page__lead', text: options.body }),
    el('p', { className: 'page__todo', text: `待补：${options.todo}` }),
    options.links && options.links.length > 0
      ? el(
          'div',
          { className: 'page__links' },
          options.links.map((link) =>
            el('button', {
              className: 'btn btn--ghost btn--large',
              type: 'button',
              text: link.label,
              onClick: () => options.navigate(link.path),
            }),
          ),
        )
      : null,
  ]);
}

/**
 * 主页上的一个大按钮。
 *
 * @param {object} options
 * @param {string} options.label
 * @param {string} options.hint
 * @param {() => void} options.onClick
 * @returns {HTMLElement}
 */
function bigTile(options) {
  return el('button', { className: 'tile', type: 'button', onClick: options.onClick }, [
    el('span', { className: 'tile__label', text: options.label }),
    el('span', { className: 'tile__hint', text: options.hint }),
  ]);
}

/**
 * 主页上的一组入口。首页按计划 §5.4 分三组，避免五个 tile 平铺像 demo 索引。
 *
 * @param {object} options
 * @param {string} options.title
 * @param {string} [options.hint]
 * @param {HTMLElement[]} options.tiles
 * @returns {HTMLElement}
 */
function tileGroup(options) {
  return el('section', { className: 'tiles__group' }, [
    el('h3', { className: 'tiles__title', text: options.title }),
    options.hint ? el('p', { className: 'tiles__hint', text: options.hint }) : null,
    el('div', { className: 'tiles' }, options.tiles),
  ]);
}

/**
 * 构建路由表。
 *
 * @param {object} hooks
 * @param {() => void} hooks.onBreak 顶部栏「休息」
 * @returns {import('../router.js').Route[]}
 */
export function createRoutes(hooks) {
  return [
    {
      id: 'welcome',
      path: '/welcome',
      title: '欢迎',
      showBack: false,
      render: (ctx) =>
        el('section', { className: 'page page--welcome' }, [
          el('h2', { className: 'page__heading page__heading--xl', text: '小步星球' }),
          el('p', { className: 'page__lead', text: '和大人一起，一次一小步。' }),
          el('div', { className: 'page__actions' }, [
            el('button', {
              className: 'btn btn--primary btn--xlarge',
              type: 'button',
              text: '开始',
              // PRD §5.1 首次进入顺序：欢迎 → 家长说明 → 主页；不跳过知情说明。
              onClick: () => ctx.navigate('/parent-intro'),
            }),
          ]),
          el('p', {
            className: 'page__note',
            text: '摄像头只在进入练习页面时、由你点击后才申请；画面只在本设备处理，不录像、不上传。',
          }),
        ]),
    },
    {
      id: 'parent-intro',
      path: '/parent-intro',
      title: '给家长的说明',
      render: (ctx) => createConsentView({ navigate: ctx.navigate }),
    },
    {
      id: 'home',
      path: '/home',
      title: '主页',
      render: (ctx) =>
        el('section', { className: 'page page--home' }, [
          el('h2', { className: 'page__heading', text: '今天想做什么？' }),
          tileGroup({
            title: '练一练',
            hint: '一次一小步，随时可以停。',
            tiles: [
              bigTile({
                label: '情景练习',
                hint: '看看可以怎么做',
                onClick: () => ctx.navigate('/scenario'),
              }),
              bigTile({
                label: '情绪镜子',
                hint: '做做表情',
                onClick: () => ctx.navigate('/emotion'),
              }),
            ],
          }),
          tileGroup({
            title: '问一问',
            hint: '把想问的记下来，慢慢聊。',
            tiles: [
              bigTile({
                label: '知识问答',
                hint: '常见问题先查一查',
                onClick: () => ctx.navigate('/knowledge'),
              }),
              bigTile({
                label: '专家留言',
                hint: '演示版，不会真的发送',
                onClick: () => ctx.navigate('/expert'),
              }),
            ],
          }),
          tileGroup({
            title: '看看效果',
            tiles: [
              bigTile({
                label: '反馈演示',
                hint: '听一听声音和字幕',
                onClick: () => ctx.navigate('/feedback'),
              }),
            ],
          }),
          // 家长角入口：长按约 2 秒才进入，短按无效，避免孩子误触
          // （PRD §7.4、AI-GUIDE-02 §6.1）。进入前把二次确认状态复位。
          el('div', { className: 'page__footer' }, [
            createLongPressButton({
              label: '家长角',
              holdMs: PARENT_HOLD_MS,
              hint: '家长请按住 2 秒',
              ariaLabel: '长按 2 秒进入家长角',
              onComplete: () => {
                resetClearConfirm();
                resetRecordsClearConfirm();
                ctx.navigate('/parent');
              },
            }).root,
          ]),
        ]),
    },
    {
      id: 'scenario',
      path: '/scenario',
      title: '情景练习',
      render: (ctx) => createScenarioPageView({ navigate: ctx.navigate }),
    },
    {
      id: 'emotion',
      path: '/emotion',
      title: '情绪镜子',
      render: (ctx) =>
        el('section', { className: 'page page--emotion' }, [
          el('h2', { className: 'page__heading', text: '情绪镜子' }),
          createEmptyState({
            title: '情绪镜子还没有接上',
            hint: '情绪识别由成员 D 的模块提供，这里先用占位。',
            action: { label: '回到主页', onClick: () => ctx.navigate('/home') },
          }),
        ]),
    },
    {
      id: 'knowledge',
      path: '/knowledge',
      title: '知识问答',
      render: (ctx) =>
        createModulePlaceholder(
          {
            id: 'knowledge',
            title: '知识问答',
            lead: '这里会是一个只在本机运行的常见问题库：先搜一搜，再看一条详情。',
            banner: '演示版：内容还是草稿（draft），要等心理老师审核；这一页目前还没有接上。',
            upcoming: [
              '常见问题条目，按「情景选择 / 情绪练习 / 使用记录」分类浏览。',
              '搜索框：输入一两个词就地筛选，不发任何网络请求。',
              '每条都标「待审核」，审核前不会改成定稿。',
              '搜不到时给一句人话和两个出口：清空搜索、回主页。',
            ],
            now: '现在这一页还没有内容可看；想先熟悉流程，可以去情景练习走一遍。',
            owner: '由成员 C 提供（本地知识库必做；免费大模型是可选实验，默认关闭，失败自动回本地）。',
            actions: [
              { label: '去情景练习', path: '/scenario', variant: 'primary' },
              { label: '回到主页', path: '/home' },
            ],
            notes: ['这一页不会保存你输入的关键词，也不会上传到任何服务器。'],
          },
          ctx.navigate,
        ),
    },
    {
      id: 'feedback',
      path: '/feedback',
      title: '反馈演示',
      render: (ctx) =>
        createModulePlaceholder(
          {
            id: 'feedback',
            title: '反馈演示',
            lead: '这一页用来试听：什么时候响、响多长、字幕跟不跟得上。',
            banner: '演示版：只在本机播放，不录音、不上传。',
            upcoming: [
              '五种音效：选对、选了另一个、拿到星星、家长确认、结束练习。',
              '语音朗读 + 同步字幕；静音后字幕照常出现。',
              '句子之间留 150–250ms 停顿，连点不叠音。',
              '打开「减少动态」后，音效与动画一起收。',
            ],
            now: '现在还没有声音可听；情景练习里可以先看到流程占位。',
            owner: '由成员 E 提供（音频自然化与 QA）；应用壳只负责入口，以及静音、减少动态与这里同步。',
            actions: [
              { label: '去情景练习', path: '/scenario', variant: 'primary' },
              { label: '回到主页', path: '/home' },
            ],
            notes: ['不申请麦克风权限、不录音；这一页只有播放，没有采集。'],
          },
          ctx.navigate,
        ),
    },
    {
      id: 'summary',
      path: '/summary',
      title: '小结',
      render: (ctx) => {
        // 计划 §5.4：小结接真实完成数与星星，不出现「得分/能力值」。
        const progress = getProgress();
        const hasPractice = progress.completedScenarios > 0 || progress.expressionCards > 0;
        return el('section', { className: 'page page--summary' }, [
          el('h2', { className: 'page__heading', text: '这次的小结' }),
          hasPractice
            ? el('div', { className: 'summary' }, [
                el('p', {
                  className: 'summary__lead',
                  text: `这次完成了 ${progress.completedScenarios} 个情景，拿到 ${progress.stars} 颗星星。`,
                }),
                progress.expressionCards > 0
                  ? el('p', { className: 'summary__meta', text: `表情卡 ${progress.expressionCards} 张。` })
                  : null,
                el('p', {
                  className: 'summary__note',
                  text: '星星只是打过卡，不代表孩子学得好不好；做一半停也可以。',
                }),
              ])
            : el('div', { className: 'summary' }, [
                el('p', { className: 'summary__lead', text: '这次还没有完成的情景。' }),
                el('p', {
                  className: 'summary__note',
                  text: '随时可以停；想再试一次，点下面的按钮就好。',
                }),
              ]),
          el('div', { className: 'page__actions page__actions--wrap' }, [
            el('button', {
              className: 'btn btn--primary btn--large',
              type: 'button',
              text: '再玩一次',
              onClick: () => ctx.navigate('/scenario'),
            }),
            el('button', {
              className: 'btn btn--ghost btn--large',
              type: 'button',
              text: '回到主页',
              onClick: () => ctx.navigate('/home'),
            }),
          ]),
        ]);
      },
    },
    {
      id: 'records',
      path: '/records',
      title: '练习记录',
      render: (ctx) => createRecordsView({ navigate: ctx.navigate }),
    },
    {
      id: 'expert',
      path: '/expert',
      title: '专家留言',
      render: (ctx) => createExpertView({ navigate: ctx.navigate }),
    },
    {
      id: 'parent',
      path: '/parent',
      title: '家长角',
      render: (ctx) => createParentCornerView({ navigate: ctx.navigate }),
    },
    {
      id: 'break',
      path: '/break',
      title: '休息一下',
      render: (ctx) =>
        el('section', { className: 'page page--break' }, [
          el('h2', { className: 'page__heading', text: '休息一下' }),
          el('p', { className: 'page__lead', text: '我们慢慢呼吸，准备好了再继续。' }),
          el('div', { className: 'page__actions' }, [
            el('button', {
              className: 'btn btn--primary btn--large',
              type: 'button',
              text: '继续',
              onClick: () => ctx.back(),
            }),
          ]),
          el('p', { className: 'page__note', text: '休息不是任务，随时可以停。' }),
        ]),
    },
  ];
}

/**
 * 「休息」按钮的默认行为：跳到休息页。
 * 抽出来是为了让壳在测试或将来接真实暂停逻辑时能替换掉。
 *
 * @param {import('../router.js').Router} router
 * @returns {() => void}
 */
export function createBreakHandler(router) {
  return () => {
    router.navigate('/break');
  };
}

/** 供外部（例如 demo 页面）复用的占位组件。 */
export { bigTile, placeholder };
