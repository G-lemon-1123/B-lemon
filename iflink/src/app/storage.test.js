/**
 * 存储层单元测试（计划 §5.1 / §5.2 / §5.3）。
 *
 * 运行方式（本分支没有 package.json，用 Node 内置 test runner）：
 *   node --test --experimental-test-isolation=none src/app/storage.test.js
 *
 * 覆盖四件事：
 *   1. 四个 key 的名称与版本号不能被手滑改掉（改了就丢家长的数据）；
 *   2. 落盘、刷新后仍在、清除只清该清的；
 *   3. 坏数据 / 隐私模式 / 无 window 一律不崩，退回内存；
 *   4. 白名单：身份信息字段根本进不来（不是「过滤掉」，是「没这条路」）。
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  MAX_EXPERT_ENTRIES,
  MAX_RECORDS,
  STORAGE_KEYS,
  STORAGE_VERSION,
  __resetStorageForTests,
  getStorageMode,
  onStorageIssue,
  readRaw,
  writeRaw,
} from './storage.js';

import {
  DEFAULT_MAX_SCENARIOS,
  __reloadSettingsForTests,
  clearProgress,
  getProgress,
  getSettings,
  isMuted,
  isReducedMotion,
  isVoiceEnabled,
  recordScenarioDone,
  resetAll,
  setExpressionEnabled,
  setMaxScenarios,
  setMuted,
  setReducedMotion,
  setSupportLevel,
  setVoiceEnabled,
} from './settings.js';

import {
  addRecord,
  clearRecords,
  countRecords,
  listRecords,
  recordsToText,
} from './records.js';

import {
  EXPERT_TOPICS,
  clearExpertEntries,
  countExpertEntries,
  expertEntriesToJson,
  getSelectableDates,
  isSelectableDate,
  listExpertEntries,
  saveExpertEntry,
  validateExpertEntry,
} from './expert.js';

/* ------------------------------------------------------------------ *
 * 假的 localStorage（真实浏览器由人工验收，这里只验逻辑）
 * ------------------------------------------------------------------ */

function createFakeStorage() {
  const map = new Map();
  return {
    map,
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
    clear() {
      map.clear();
    },
  };
}

/** 装一个「浏览器」，返回它的 localStorage。 */
function installBrowser() {
  const localStorage = createFakeStorage();
  globalThis.window = { localStorage };
  return localStorage;
}

/** 装一个「写不进去」的浏览器（隐私模式 / 配额满）。 */
function installBrokenBrowser() {
  globalThis.window = {
    localStorage: {
      getItem() {
        throw new Error('SecurityError: storage disabled');
      },
      setItem() {
        throw new Error('QuotaExceededError');
      },
      removeItem() {
        throw new Error('SecurityError');
      },
    },
  };
}

/** 每个用例前把环境、探测结果、模块状态全部复位。 */
function resetAllEnvironments() {
  delete globalThis.window;
  __resetStorageForTests();
  __reloadSettingsForTests();
}

/* ------------------------------------------------------------------ *
 * 1. key 与版本
 * ------------------------------------------------------------------ */

test('四个 key 的名字固定为 xiaobu.*.v1', () => {
  assert.equal(STORAGE_KEYS.settings, 'xiaobu.settings.v1');
  assert.equal(STORAGE_KEYS.progress, 'xiaobu.progress.v1');
  assert.equal(STORAGE_KEYS.records, 'xiaobu.records.v1');
  assert.equal(STORAGE_KEYS.expert, 'xiaobu.expert.v1');
});

test('信封版本号是 1，上限是 30 条记录 / 20 条留言', () => {
  assert.equal(STORAGE_VERSION, 1);
  assert.equal(MAX_RECORDS, 30);
  assert.equal(MAX_EXPERT_ENTRIES, 20);
});

test('写入后带上版本号信封，读回来是原来那份数据', () => {
  resetAllEnvironments();
  const storage = installBrowser();
  writeRaw(STORAGE_KEYS.settings, { muted: true });
  const payload = JSON.parse(storage.getItem(STORAGE_KEYS.settings));
  assert.equal(payload.v, 1);
  assert.deepEqual(readRaw(STORAGE_KEYS.settings), { muted: true });
});

test('版本号对不上时回默认值，而不是把老结构当新结构用', () => {
  resetAllEnvironments();
  const storage = installBrowser();
  storage.setItem(STORAGE_KEYS.settings, JSON.stringify({ v: 0, data: { maxScenarios: 3 } }));
  assert.equal(getSettings().maxScenarios, DEFAULT_MAX_SCENARIOS);
});

test('JSON 坏了不崩，回默认值', () => {
  resetAllEnvironments();
  const storage = installBrowser();
  storage.setItem(STORAGE_KEYS.settings, '{这不是 JSON');
  assert.deepEqual(getSettings().expressions, { happy: true, surprised: true, sad: true, angry: true });
});

/* ------------------------------------------------------------------ *
 * 2. 设置：落盘、刷新保留、白名单
 * ------------------------------------------------------------------ */

test('改了设置就落盘，刷新（重新加载模块）后还在', () => {
  resetAllEnvironments();
  installBrowser();
  setMaxScenarios(3);
  setMuted(true);
  setVoiceEnabled(false);
  setReducedMotion(true);
  __reloadSettingsForTests();
  const settings = getSettings();
  assert.equal(settings.maxScenarios, 3);
  assert.equal(settings.muted, true);
  assert.equal(settings.voice, false);
  assert.equal(settings.reducedMotion, true);
});

test('默认值：不静音、开语音、不减少动态', () => {
  resetAllEnvironments();
  installBrowser();
  assert.equal(isMuted(), false);
  assert.equal(isVoiceEnabled(), true);
  assert.equal(isReducedMotion(), false);
});

test('表情开关逐个生效并落盘', () => {
  resetAllEnvironments();
  installBrowser();
  setExpressionEnabled('sad', false);
  __reloadSettingsForTests();
  assert.equal(getSettings().expressions.sad, false);
  assert.equal(getSettings().expressions.happy, true);
});

test('非法的单次情景数量被忽略，保留原值', () => {
  resetAllEnvironments();
  installBrowser();
  assert.equal(setMaxScenarios(9), DEFAULT_MAX_SCENARIOS);
  assert.equal(setMaxScenarios(4), 4);
});

test('非法的支持等级被忽略', () => {
  resetAllEnvironments();
  installBrowser();
  assert.equal(setSupportLevel('简单'), 'auto');
  assert.equal(setSupportLevel(2), 2);
});

test('手改过的本地数据：多余字段进不来，越界值回默认', () => {
  resetAllEnvironments();
  const storage = installBrowser();
  storage.setItem(
    STORAGE_KEYS.settings,
    JSON.stringify({
      v: 1,
      data: {
        maxScenarios: 99,
        supportLevel: '困难',
        childName: '小明',
        school: '某某小学',
        muted: 'yes',
      },
    }),
  );
  const settings = getSettings();
  assert.equal(settings.maxScenarios, DEFAULT_MAX_SCENARIOS);
  assert.equal(settings.supportLevel, 'auto');
  assert.equal(settings.muted, false);
  assert.equal(Object.hasOwn(settings, 'childName'), false);
  assert.equal(Object.hasOwn(settings, 'school'), false);
});

/* ------------------------------------------------------------------ *
 * 3. 进度与清除
 * ------------------------------------------------------------------ */

test('进度落盘：星星和完成数刷新后还在', () => {
  resetAllEnvironments();
  installBrowser();
  recordScenarioDone({ stars: 2 });
  recordScenarioDone();
  __reloadSettingsForTests();
  const progress = getProgress();
  assert.equal(progress.completedScenarios, 2);
  assert.equal(progress.stars, 3);
});

test('清除练习记录只清进度，设置保持不变', () => {
  resetAllEnvironments();
  installBrowser();
  setMaxScenarios(3);
  setMuted(true);
  recordScenarioDone({ stars: 2 });
  clearProgress();

  const progress = getProgress();
  assert.equal(progress.stars, 0);
  assert.equal(progress.completedScenarios, 0);
  assert.equal(progress.lastUsedDate, null);

  __reloadSettingsForTests();
  const settings = getSettings();
  assert.equal(settings.maxScenarios, 3);
  assert.equal(settings.muted, true);
});

/* ------------------------------------------------------------------ *
 * 4. 兜底：隐私模式 / 无 window / 提示只来一次
 * ------------------------------------------------------------------ */

test('隐私模式下退回内存，页面不崩，本次仍读到刚写的值', () => {
  resetAllEnvironments();
  installBrokenBrowser();
  assert.equal(getStorageMode(), 'memory');
  setMaxScenarios(4);
  assert.equal(getSettings().maxScenarios, 4);
});

test('没有 window（Node 环境）也不崩', () => {
  resetAllEnvironments();
  assert.equal(getStorageMode(), 'memory');
  assert.equal(setVoiceEnabled(false), false);
  assert.equal(isVoiceEnabled(), false);
});

test('存储不可用只提示一次，不反复打扰家长', () => {
  resetAllEnvironments();
  installBrokenBrowser();
  let count = 0;
  const off = onStorageIssue(() => {
    count += 1;
  });
  setMaxScenarios(3);
  setMuted(true);
  setReducedMotion(true);
  off();
  assert.equal(count, 1);
});

/* ------------------------------------------------------------------ *
 * 5. 练习记录
 * ------------------------------------------------------------------ */

test('记录一条：最新在前', () => {
  resetAllEnvironments();
  installBrowser();
  addRecord({ scenarioId: 's1', title: '同学不小心撞到', correct: true, stars: 1 });
  addRecord({ scenarioId: 's2', title: '想加入游戏', correct: false, hintUsed: true, stars: 0 });
  const list = listRecords();
  assert.equal(list.length, 2);
  assert.equal(list[0].scenarioId, 's2');
  assert.equal(list[1].scenarioId, 's1');
});

test('超过 30 条丢掉最旧的一条', () => {
  resetAllEnvironments();
  installBrowser();
  for (let i = 0; i < 31; i += 1) {
    addRecord({ scenarioId: `s${i}`, title: `第 ${i} 个情景` });
  }
  assert.equal(countRecords(), 30);
  const list = listRecords();
  assert.equal(list[0].scenarioId, 's30');
  assert.equal(list[29].scenarioId, 's1');
});

test('身份信息字段进不了记录（姓名/学校/备注）', () => {
  resetAllEnvironments();
  installBrowser();
  addRecord({
    scenarioId: 's1',
    title: '情景',
    childName: '小明',
    school: '某某小学',
    note: '备注',
    rawFrame: 'data:image/png;base64,...',
  });
  const [record] = listRecords();
  assert.deepEqual(Object.keys(record).sort(), [
    'correct',
    'date',
    'hintUsed',
    'scenarioId',
    'stars',
    'title',
  ]);
});

test('没有情景 id 的记录不写，返回 null', () => {
  resetAllEnvironments();
  installBrowser();
  assert.equal(addRecord({ title: '只有标题' }), null);
  assert.equal(countRecords(), 0);
});

test('标题超过 24 字被截断，不会把整段文案塞进存储', () => {
  resetAllEnvironments();
  installBrowser();
  const long = '一'.repeat(50);
  addRecord({ scenarioId: 's1', title: long });
  assert.equal(listRecords()[0].title.length, 24);
});

test('复制给治疗师的文字：有日期和星星，不出现「错误/失败」', () => {
  resetAllEnvironments();
  installBrowser();
  addRecord({ scenarioId: 's1', title: '想加入游戏', correct: false, stars: 0 });
  const text = recordsToText();
  assert.match(text, /想加入游戏/);
  assert.match(text, /星星 0/);
  assert.doesNotMatch(text, /错误|失败/);
  assert.match(text, /选了另一个/);
});

test('清除记录只清 records，设置和其他数据不受影响', () => {
  resetAllEnvironments();
  installBrowser();
  setMuted(true);
  addRecord({ scenarioId: 's1', title: '情景' });
  clearRecords();
  assert.equal(countRecords(), 0);
  assert.equal(isMuted(), true);
});

/* ------------------------------------------------------------------ *
 * 6. 专家预约 / 留言
 * ------------------------------------------------------------------ */

const today = new Date(2026, 10, 29); // 2026-11-29，固定日期便于断言

test('正常保存一条留言', () => {
  resetAllEnvironments();
  installBrowser();
  const result = saveExpertEntry(
    {
      nickname: '一位家长',
      topic: EXPERT_TOPICS[0],
      preferredDate: '2026-12-01',
      message: '想问问情景练习的节奏。',
    },
    today,
  );
  assert.equal(result.ok, true);
  assert.equal(countExpertEntries(), 1);
  assert.equal(listExpertEntries()[0].topic, EXPERT_TOPICS[0]);
});

test('主题不在列表里就报错，不写半条', () => {
  resetAllEnvironments();
  installBrowser();
  const result = saveExpertEntry(
    { topic: '随便聊聊', preferredDate: '2026-12-01', message: '你好' },
    today,
  );
  assert.equal(result.ok, false);
  assert.match(result.errors.topic, /主题/);
  assert.equal(countExpertEntries(), 0);
});

test('期望时间超出未来 7 天就报错', () => {
  resetAllEnvironments();
  installBrowser();
  assert.equal(isSelectableDate('2026-12-10', today), false);
  assert.equal(isSelectableDate('2026-12-01', today), true);
  const result = saveExpertEntry(
    { topic: '其他', preferredDate: '2026-12-10', message: '你好' },
    today,
  );
  assert.equal(result.ok, false);
  assert.match(result.errors.preferredDate, /7 天/);
});

test('留言超过 300 字就报错', () => {
  resetAllEnvironments();
  installBrowser();
  const result = validateExpertEntry(
    { topic: '其他', preferredDate: '2026-12-01', message: '啊'.repeat(301) },
    today,
  );
  assert.equal(result.ok, false);
  assert.match(result.errors.message, /300/);
});

test('留言不能为空', () => {
  resetAllEnvironments();
  installBrowser();
  const result = validateExpertEntry({ topic: '其他', preferredDate: '2026-12-01', message: '   ' }, today);
  assert.equal(result.ok, false);
  assert.match(result.errors.message, /写一句/);
});

test('最多 20 条，超过丢最旧', () => {
  resetAllEnvironments();
  installBrowser();
  for (let i = 0; i < 21; i += 1) {
    saveExpertEntry(
      { topic: '其他', preferredDate: '2026-12-01', message: `第 ${i} 条` },
      today,
    );
  }
  assert.equal(countExpertEntries(), 20);
  const list = listExpertEntries();
  assert.equal(list[0].message, '第 20 条');
  assert.equal(list[19].message, '第 1 条');
});

test('导出的 JSON 里没有联系方式、姓名、学校字段', () => {
  resetAllEnvironments();
  installBrowser();
  saveExpertEntry(
    { nickname: '家长', topic: '其他', preferredDate: '2026-12-01', message: '你好' },
    today,
  );
  const json = expertEntriesToJson();
  assert.doesNotMatch(json, /联系方式|phone|contact|school|学校/);
  const parsed = JSON.parse(json);
  assert.equal(parsed.entries.length, 1);
  assert.deepEqual(Object.keys(parsed.entries[0]).sort(), [
    'createdAt',
    'message',
    'nickname',
    'preferredDate',
    'summary',
    'topic',
  ]);
});

test('清空留言不影响设置', () => {
  resetAllEnvironments();
  installBrowser();
  setMuted(true);
  saveExpertEntry({ topic: '其他', preferredDate: '2026-12-01', message: '你好' }, today);
  clearExpertEntries();
  assert.equal(countExpertEntries(), 0);
  assert.equal(isMuted(), true);
});

test('可选日期正好 7 天，且第一天是今天', () => {
  const dates = getSelectableDates(today);
  assert.equal(dates.length, 7);
  assert.equal(dates[0].value, '2026-11-29');
  assert.match(dates[0].label, /今天/);
});

/* ------------------------------------------------------------------ *
 * 7. 全清（测试与「重新开始」用）
 * ------------------------------------------------------------------ */

test('resetAll 之后设置与进度都回默认', () => {
  resetAllEnvironments();
  installBrowser();
  setMaxScenarios(3);
  recordScenarioDone({ stars: 5 });
  resetAll();
  __reloadSettingsForTests();
  assert.equal(getSettings().maxScenarios, DEFAULT_MAX_SCENARIOS);
  assert.equal(getProgress().stars, 0);
});
