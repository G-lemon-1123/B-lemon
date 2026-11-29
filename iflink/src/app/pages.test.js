/**
 * 页面渲染测试：首页五入口、家长角三开关、练习记录、专家留言、小结。
 *
 * 运行方式（本分支没有 package.json）：
 *   node --test --experimental-test-isolation=none src/app/pages.test.js
 *
 * 这里验的是**结构与文案**，不是浏览器行为；真实外观、焦点顺序、平板不溢出
 * 仍要人工在浏览器里点（HANDOFF 里写「待人工验收」，不写成已通过）。
 */

import test from 'node:test';
import assert from 'node:assert/strict';

/* ------------------------------------------------------------------ *
 * 极简 DOM 桩（与 parent-control-bar.test.js 同一套路，合并式赋值）
 * ------------------------------------------------------------------ */

const makeText = (text) => ({ nodeType: 3, textContent: String(text), children: [] });

function makeEl(tag) {
  const node = {
    nodeType: 1,
    tagName: String(tag).toUpperCase(),
    className: '',
    textContent: '',
    value: '',
    checked: false,
    hidden: false,
    dataset: {},
    style: { setProperty() {} },
    attributes: {},
    listeners: {},
    children: [],
    parentNode: null,
    get firstChild() {
      return this.children.length ? this.children[0] : null;
    },
    setAttribute(name, value) {
      this.attributes[name] = String(value);
    },
    getAttribute(name) {
      return Object.hasOwn(this.attributes, name) ? this.attributes[name] : null;
    },
    removeAttribute(name) {
      delete this.attributes[name];
    },
    addEventListener(type, handler) {
      (this.listeners[type] ||= []).push(handler);
    },
    removeEventListener(type, handler) {
      const list = this.listeners[type];
      if (!list) return;
      const index = list.indexOf(handler);
      if (index >= 0) list.splice(index, 1);
    },
    appendChild(child) {
      child.parentNode = this;
      this.children.push(child);
      return child;
    },
    removeChild(child) {
      const index = this.children.indexOf(child);
      if (index >= 0) this.children.splice(index, 1);
      child.parentNode = null;
    },
    classList: {
      add() {},
      remove() {},
      toggle() {},
      contains() {
        return false;
      },
    },
    focus() {},
    querySelector() {
      return null;
    },
    querySelectorAll() {
      return [];
    },
  };
  return node;
}

globalThis.document = {
  ...(globalThis.document ?? {}),
  createElement: makeEl,
  createTextNode: makeText,
  getElementById: () => null,
  addEventListener() {},
  removeEventListener() {},
  readyState: 'complete',
  title: '',
  documentElement: { classList: { add() {}, remove() {}, toggle() {} } },
  body: makeEl('body'),
};

globalThis.window = {
  ...(globalThis.window ?? {}),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (id) => clearTimeout(id),
  requestAnimationFrame: (fn) => setTimeout(() => fn(0), 16),
  cancelAnimationFrame: (id) => clearTimeout(id),
  location: { search: '' },
  history: { pushState() {}, replaceState() {} },
};

/* ------------------------------------------------------------------ *
 * 被测试的模块（DOM 桩就位后再 import）
 * ------------------------------------------------------------------ */

const { createRoutes } = await import('./routes.js');
const { __resetStorageForTests } = await import('./storage.js');
const settingsModule = await import('./settings.js');
const recordsModule = await import('./records.js');

/* ------------------------------------------------------------------ *
 * 辅助
 * ------------------------------------------------------------------ */

/** 把一棵桩树摊平成文字，用来断言文案。 */
function allText(node) {
  if (!node) return '';
  if (node.nodeType === 3) return node.textContent;
  return (node.textContent || '') + (node.children || []).map(allText).join(' ');
}

/** 按 class 找元素（class 是空格分隔的，按词匹配）。 */
function findAll(node, className) {
  const found = [];
  const walk = (current) => {
    if (!current || current.nodeType === 3) return;
    if (typeof current.className === 'string' && current.className.split(/\s+/).includes(className)) {
      found.push(current);
    }
    for (const child of current.children || []) walk(child);
  };
  walk(node);
  return found;
}

/** 按 id 找元素。 */
function findById(node, id) {
  let found = null;
  const walk = (current) => {
    if (found !== null || !current || current.nodeType === 3) return;
    if (current.attributes && current.attributes.id === id) {
      found = current;
      return;
    }
    for (const child of current.children || []) walk(child);
  };
  walk(node);
  return found;
}

/** 按标签名数节点（用来断言占位页没有假控件）。 */
function countTag(node, tag) {
  let count = 0;
  const walk = (current) => {
    if (!current || current.nodeType === 3) return;
    if (String(current.tagName).toLowerCase() === tag) count += 1;
    for (const child of current.children || []) walk(child);
  };
  walk(node);
  return count;
}

/** 复位环境并返回一个「导航记录器」，用来断言入口指向哪一页。 */
function setup() {
  __resetStorageForTests();
  settingsModule.__reloadSettingsForTests();
  const visited = [];
  const routes = createRoutes({ onBreak() {} });
  const byPath = new Map(routes.map((route) => [route.path, route]));
  const render = (path) => {
    const route = byPath.get(path);
    assert.ok(route, `路由表里没有 ${path}`);
    return route.render({ navigate: (next) => visited.push(next), back: () => {} });
  };
  return { visited, render, byPath };
}

/* ------------------------------------------------------------------ *
 * 首页
 * ------------------------------------------------------------------ */

test('首页是 3 组 5 个入口', () => {
  const { render } = setup();
  const home = render('/home');
  const groups = findAll(home, 'tiles__group');
  const tiles = findAll(home, 'tile');
  assert.equal(groups.length, 3);
  assert.equal(tiles.length, 5);
});

test('首页有五个入口的名字，且不再有「手势演示」入口', () => {
  const { render } = setup();
  const text = allText(render('/home'));
  for (const label of ['情景练习', '情绪镜子', '知识问答', '专家留言', '反馈演示']) {
    assert.match(text, new RegExp(label), `首页缺少「${label}」`);
  }
  assert.doesNotMatch(text, /手势演示/);
});

test('首页仍然保留长按 2 秒的家长角入口', () => {
  const { render } = setup();
  const home = render('/home');
  assert.ok(findAll(home, 'longpress').length === 1, '家长角长按入口不见了');
  assert.match(allText(home), /按住 2 秒/);
});

/* ------------------------------------------------------------------ *
 * 家长角
 * ------------------------------------------------------------------ */

test('家长角有声音、语音、减少动态三个开关', () => {
  const { render } = setup();
  const text = allText(render('/parent'));
  for (const label of ['声音', '语音', '减少动态']) {
    assert.match(text, new RegExp(label), `家长角缺少「${label}」开关`);
  }
});

test('声音开关与顶栏静音是同一份状态：设为静音后显示「关」', () => {
  const { render } = setup();
  settingsModule.setMuted(true);
  const text = allText(render('/parent'));
  assert.match(text, /和顶部栏的静音是同一个开关/);
  // 声音这一行的按钮文案应为「关」
  const rows = findAll(render('/parent'), 'settings__row');
  const soundRow = rows.find((row) => allText(row).includes('和顶部栏的静音是同一个开关'));
  assert.ok(soundRow, '找不到声音这一行');
  assert.match(allText(soundRow), /关/);
});

test('家长角能进练习记录和专家留言', () => {
  const { render, visited } = setup();
  const parent = render('/parent');
  const labels = findAll(parent, 'btn').map((node) => node.textContent);
  assert.ok(labels.includes('查看练习记录'));
  assert.ok(labels.includes('预约或留言'));
});

test('家长角不再声称「只存在内存、刷新会恢复默认」', () => {
  const { render } = setup();
  const text = allText(render('/parent'));
  assert.doesNotMatch(text, /刷新页面会恢复默认/);
  assert.match(text, /只存在这台设备的浏览器里/);
});

/* ------------------------------------------------------------------ *
 * 练习记录
 * ------------------------------------------------------------------ */

test('没有记录时给出口，不是死胡同', () => {
  const { render } = setup();
  const records = render('/records');
  const text = allText(records);
  assert.match(text, /还没有练习记录/);
  assert.ok(findAll(records, 'empty').length === 1);
  const buttons = findAll(records, 'btn').map((node) => node.textContent);
  assert.ok(buttons.includes('去做一次练习'));
});

test('有记录时列出日期、情景、对错、提示与星星', () => {
  const { render } = setup();
  recordsModule.addRecord({
    scenarioId: 's1',
    title: '想加入游戏',
    correct: false,
    hintUsed: true,
    stars: 0,
  });
  const text = allText(render('/records'));
  assert.match(text, /想加入游戏/);
  assert.match(text, /选了另一个/);
  assert.match(text, /用了提示/);
  assert.match(text, /星星 0/);
});

test('记录页不显示任何身份信息字段', () => {
  const { render } = setup();
  recordsModule.addRecord({ scenarioId: 's1', title: '情景', childName: '小明', school: '某小学' });
  const text = allText(render('/records'));
  assert.doesNotMatch(text, /小明|某小学/);
});

test('记录页提供复制与清除，清除要二次确认', () => {
  const { render } = setup();
  recordsModule.addRecord({ scenarioId: 's1', title: '情景' });
  const records = render('/records');
  const text = allText(records);
  assert.match(text, /复制给治疗师/);

  const clearButton = findAll(records, 'btn').find((node) => node.textContent === '清除练习记录');
  assert.ok(clearButton, '缺少清除按钮');
  clearButton.listeners.click[0]();

  const confirmView = render('/records');
  assert.match(allText(confirmView), /确认清除/);
  assert.match(allText(confirmView), /清除后不能恢复/);

  // 收尾：点「取消」把状态复位，别影响后面的用例。
  const cancel = findAll(confirmView, 'btn').find((node) => node.textContent === '取消');
  cancel.listeners.click[0]();
});

/* ------------------------------------------------------------------ *
 * 专家留言
 * ------------------------------------------------------------------ */

test('专家页顶部固定一条「演示版、不会发送」', () => {
  const { render } = setup();
  const expert = render('/expert');
  const banners = findAll(expert, 'banner');
  assert.ok(banners.length >= 1, '缺少演示版横幅');
  assert.match(allText(banners[0]), /不会发送/);
});

test('专家页没有联系方式输入框（不收集身份信息）', () => {
  const { render } = setup();
  const expert = render('/expert');
  assert.equal(findById(expert, 'expert-contact'), null);
  const labels = findAll(expert, 'field__label').map((node) => node.textContent);
  assert.equal(labels.includes('联系方式'), false);
  // 只允许「不要写联系方式」这类提醒，不允许真的有一个联系方式字段。
  assert.match(allText(expert), /为什么没有「联系方式」这一栏/);
});

test('专家页有必填确认勾选框和主题、时间、留言字段', () => {
  const { render } = setup();
  const expert = render('/expert');
  assert.ok(findById(expert, 'expert-confirm'), '缺少「我知道这是演示版」勾选框');
  assert.ok(findById(expert, 'expert-topic'), '缺少主题');
  assert.ok(findById(expert, 'expert-date'), '缺少期望时间');
  assert.ok(findById(expert, 'expert-message'), '缺少留言');
  assert.match(allText(expert), /不要填孩子的姓名|不要写孩子姓名/);
});

test('专家页替家长想好了「期望时间」只能在 7 天里选', () => {
  const { render } = setup();
  const dateSelect = findById(render('/expert'), 'expert-date');
  assert.equal(dateSelect.children.length, 7);
});

/* ------------------------------------------------------------------ *
 * 小结
 * ------------------------------------------------------------------ */

test('小结接真实星星与完成数，且不出现「得分/能力值」', () => {
  const { render } = setup();
  settingsModule.recordScenarioDone({ stars: 2 });
  const text = allText(render('/summary'));
  assert.match(text, /完成了 1 个情景/);
  assert.match(text, /2 颗星星/);
  assert.doesNotMatch(text, /得分|能力值/);
});

test('还没有练习时小结不吓人，给「再玩一次」出口', () => {
  const { render } = setup();
  const summary = render('/summary');
  assert.match(allText(summary), /还没有完成的情景/);
  assert.ok(findAll(summary, 'btn').map((node) => node.textContent).includes('再玩一次'));
});

test('确认清除后列表真的消失，并提示「记录已清除，设置保留」', () => {
  const { render } = setup();
  settingsModule.setMuted(true);
  recordsModule.addRecord({ scenarioId: 's1', title: '情景' });

  const first = render('/records');
  findAll(first, 'btn').find((node) => node.textContent === '清除练习记录').listeners.click[0]();

  const confirmView = render('/records');
  findAll(confirmView, 'btn').find((node) => node.textContent === '确认清除').listeners.click[0]();

  const after = allText(render('/records'));
  assert.match(after, /记录已清除，设置保留/);
  assert.match(after, /还没有练习记录/);
  assert.equal(recordsModule.countRecords(), 0);
  assert.equal(settingsModule.isMuted(), true);
});

/* ------------------------------------------------------------------ *
 * 占位页（知识 / 反馈）
 * ------------------------------------------------------------------ */

test('知识问答占位页：说清未接入、写明由成员 C 提供、内容标待审核', () => {
  const { render } = setup();
  const page = render('/knowledge');
  const text = allText(page);
  assert.match(text, /还没有接上/);
  assert.match(text, /成员 C/);
  assert.match(text, /待审核/);
  assert.match(text, /草稿|draft/);
  assert.match(text, /不发任何网络请求/);
});

test('知识问答占位页不放假控件（没有搜索框，也没假装能搜）', () => {
  const { render } = setup();
  const page = render('/knowledge');
  assert.equal(countTag(page, 'input'), 0, '占位页出现了输入框，会让人以为能搜');
  assert.equal(countTag(page, 'select'), 0);
  assert.equal(countTag(page, 'textarea'), 0);
  const buttons = findAll(page, 'btn').map((node) => node.textContent);
  assert.deepEqual(buttons, ['去情景练习', '回到主页']);
  assert.ok(findAll(page, 'banner').length === 1, '缺少「未接入 / 草稿」横幅');
});

test('反馈演示占位页：写明由成员 E 提供、只播放不采集、给出音效与字幕边界', () => {
  const { render } = setup();
  const page = render('/feedback');
  const text = allText(page);
  assert.match(text, /成员 E/);
  assert.match(text, /不录音|不采集/);
  assert.match(text, /150–250ms/);
  assert.match(text, /五种音效/);
  assert.equal(countTag(page, 'input'), 0, '占位页出现了输入框');
  assert.equal(countTag(page, 'button'), findAll(page, 'btn').length, '出现了不是按钮的按钮');
});

test('两个占位页都标了「演示版」，且不宣称已有内容', () => {
  const { render } = setup();
  for (const path of ['/knowledge', '/feedback']) {
    const page = render(path);
    assert.match(allText(page), /演示版/, `${path} 缺少「演示版」标识`);
    assert.equal(findAll(page, 'banner--demo').length, 1, `${path} 的横幅不是演示版样式`);
    assert.doesNotMatch(allText(page), /已经可以|已上线|已审核通过/, `${path} 宣称了没发生的事`);
  }
});

test('?cards=real 不白屏：说清是整合开关、写明成员 C、给「切回演示版」的真链接', () => {
  const { render } = setup();
  const previous = globalThis.window.location.search;
  globalThis.window.location.search = '?cards=real';
  try {
    const page = render('/scenario');
    const text = allText(page);

    assert.match(text, /情景练习/);
    assert.match(text, /成员 C/);
    assert.match(text, /还没有并入|未提供/, '没说明「模块没到」，演示时会被当成坏了');
    assert.match(text, /处理方式|切回/, '没给出路');

    // 「用演示版继续」必须是真链接，改的是 URL 开关，不是假按钮。
    const link = findAll(page, 'btn').find((node) => node.tagName === 'A');
    assert.ok(link, '缺少切回 mock 的链接');
    assert.match(link.attributes.href, /cards=mock/);
    assert.match(link.attributes.href, /#\/scenario/);
  } finally {
    globalThis.window.location.search = previous;
  }
});

test('?cards=real 时不渲染 mock 内容，也不显示开发控件', () => {
  const { render } = setup();
  const previous = globalThis.window.location.search;
  globalThis.window.location.search = '?cards=real';
  try {
    const page = render('/scenario');
    assert.equal(findAll(page, 'scenario-option').length, 0, '真实模块模式下不该出现演示答案卡');
    assert.equal(findAll(page, 'scenario-meta').length, 0, '开发徽章没隐藏');
    assert.equal(findAll(page, 'scenario-devlog').length, 0, '开发日志没隐藏');
    assert.equal(findAll(page, 'banner--demo').length, 1, '缺少「真实模块未提供」横幅');
  } finally {
    globalThis.window.location.search = previous;
  }
});

/* ------------------------------------------------------------------ *
 * 全站口径
 * ------------------------------------------------------------------ */

test('新页面都不出现医疗口径的词', () => {
  const { render } = setup();
  const text = ['/home', '/records', '/expert', '/summary', '/parent', '/knowledge', '/feedback']
    .map((path) => allText(render(path)))
    .join(' ');
  for (const word of ['诊断', '治愈', '临床验证', '准确率', '疗效']) {
    assert.doesNotMatch(text, new RegExp(word), `出现了不该有的词：${word}`);
  }
  // 「治疗师」是收件人称呼，允许；「治疗 / 治疗效果」这类口径不允许。
  assert.doesNotMatch(text, /治疗(?!师)/);
});
