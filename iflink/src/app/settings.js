/**
 * 家长设置与练习进度 —— 存本机浏览器，刷新后保留。
 *
 * 依据《本周开发收口计划》§5.1：
 *   xiaobu.settings.v1  只存设置（表情开关、单次情景数量、支持等级、静音、语音、减少动态）
 *   xiaobu.progress.v1  只存计数和日期（星星、完成情景数、表情卡、练习次数、最后使用日期）
 *
 * 绝不存什么（写进白名单，多一个字段都进不来）：
 *   原始画面、人脸/手部关键点、姓名、生日、学校、联系方式、任何可识别身份的信息。
 *
 * 三条行为约定：
 *   1. 白名单 + 逐字段校验：坏值、超范围值、多出来的字段一律丢弃并回默认值，
 *      不因为本地数据被人改过就让页面崩。
 *   2. 存储不可用（隐私模式 / 配额满 / Node 测试）时自动退内存，页面照常能用，
 *      由 storage.js 统一给一句提示；本文件不弹窗。
 *   3. 「清除练习记录」只清 progress，不动 settings（计划 §5.2）。
 *
 * 措辞纪律：支持等级是「多提示 / 标准 / 少提示」，不给孩子看到「简单/困难」。
 */

import { STORAGE_KEYS, readRaw, writeRaw, removeKey } from './storage.js';

/** 四种表情的固定顺序（与合同 §4.2 一致）。 */
export const EXPRESSION_IDS = Object.freeze(['happy', 'surprised', 'sad', 'angry']);

/** 表情显示名；孩子与家长看到的是中文。 */
export const EXPRESSION_LABELS = Object.freeze({
  happy: '开心',
  surprised: '惊讶',
  sad: '难过',
  angry: '生气',
});

/** 单次情景数量的可选值（PRD §7.4：默认 5，建议 3–5）。 */
export const MAX_SCENARIO_CHOICES = Object.freeze([3, 4, 5]);

/** 单次情景数量默认值（PRD §5.1、§7.4）。 */
export const DEFAULT_MAX_SCENARIOS = 5;

/**
 * 支持等级选项。
 * `auto` 表示交给自适应引擎；数字与合同 §2.3 的 SupportLevel 一致。
 *
 * @type {ReadonlyArray<{value: 'auto' | 0 | 1 | 2, label: string, hint: string}>}
 */
export const SUPPORT_CHOICES = Object.freeze([
  { value: 'auto', label: '自动', hint: '按孩子表现自动调整' },
  { value: 0, label: '多提示', hint: '提示更早、目标更大' },
  { value: 1, label: '标准', hint: '默认难度' },
  { value: 2, label: '少提示', hint: '提示更晚、更独立' },
]);

/** 默认支持等级：自动。 */
export const DEFAULT_SUPPORT_LEVEL = 'auto';

/** 每次「清除练习记录」后显示的提示，供界面复用同一句话。 */
export const CLEAR_DONE_TEXT = '练习记录已清除。设置保持不变。';

/** 设置默认值。新会话 / 坏数据 / 清除后都回这里。 */
export const DEFAULT_SETTINGS = Object.freeze({
  expressions: Object.freeze({ happy: true, surprised: true, sad: true, angry: true }),
  maxScenarios: DEFAULT_MAX_SCENARIOS,
  supportLevel: DEFAULT_SUPPORT_LEVEL,
  muted: false,
  voice: true,
  reducedMotion: false,
});

/** 进度默认值。 */
export const DEFAULT_PROGRESS = Object.freeze({
  stars: 0,
  completedScenarios: 0,
  expressionCards: 0,
  sessions: 0,
  lastUsedDate: null,
});

/* ------------------------------------------------------------------ *
 * 白名单校验
 * ------------------------------------------------------------------ */

/**
 * 只认这几个字段；缺的、坏的、多的都回默认值。
 *
 * @param {unknown} raw
 * @returns {{expressions: Record<string, boolean>, maxScenarios: number, supportLevel: 'auto' | 0 | 1 | 2, muted: boolean, voice: boolean, reducedMotion: boolean}}
 */
function normalizeSettings(raw) {
  const source = typeof raw === 'object' && raw !== null ? raw : {};
  const rawExpressions =
    typeof source.expressions === 'object' && source.expressions !== null
      ? source.expressions
      : {};

  /** @type {Record<string, boolean>} */
  const expressions = {};
  for (const id of EXPRESSION_IDS) {
    expressions[id] = rawExpressions[id] === false ? false : true;
  }

  const maxScenarios = MAX_SCENARIO_CHOICES.includes(source.maxScenarios)
    ? source.maxScenarios
    : DEFAULT_MAX_SCENARIOS;

  const supportLevel =
    source.supportLevel === 'auto' || [0, 1, 2].includes(source.supportLevel)
      ? source.supportLevel
      : DEFAULT_SUPPORT_LEVEL;

  return {
    expressions,
    maxScenarios,
    supportLevel,
    muted: source.muted === true,
    voice: source.voice === false ? false : true,
    reducedMotion: source.reducedMotion === true,
  };
}

/**
 * 进度只认计数与日期；负数、小数、乱写的字符串一律回 0 / null。
 *
 * @param {unknown} raw
 * @returns {{stars: number, completedScenarios: number, expressionCards: number, sessions: number, lastUsedDate: string | null}}
 */
function normalizeProgress(raw) {
  const source = typeof raw === 'object' && raw !== null ? raw : {};
  const count = (value) => (Number.isSafeInteger(value) && value > 0 ? value : 0);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(source.lastUsedDate))
    ? String(source.lastUsedDate)
    : null;
  return {
    stars: count(source.stars),
    completedScenarios: count(source.completedScenarios),
    expressionCards: count(source.expressionCards),
    sessions: count(source.sessions),
    lastUsedDate: date,
  };
}

/* ------------------------------------------------------------------ *
 * 模块状态
 * ------------------------------------------------------------------ */

/** @type {ReturnType<typeof normalizeSettings>} */
let settings = normalizeSettings(DEFAULT_SETTINGS);

/** @type {ReturnType<typeof normalizeProgress>} */
let progress = normalizeProgress(DEFAULT_PROGRESS);

/** 首次访问时从本机读一次，之后以内存状态为准。 */
let loaded = false;

/** 从本机读一次；坏数据直接回默认值，不留半截状态。 */
function ensureLoaded() {
  if (loaded) return;
  loaded = true;
  settings = normalizeSettings(readRaw(STORAGE_KEYS.settings));
  progress = normalizeProgress(readRaw(STORAGE_KEYS.progress));
}

/** 落盘当前设置。写失败时 storage 会退内存，这里不做额外处理。 */
function persistSettings() {
  writeRaw(STORAGE_KEYS.settings, settings);
}

/** 落盘当前进度。 */
function persistProgress() {
  writeRaw(STORAGE_KEYS.progress, progress);
}

/* ------------------------------------------------------------------ *
 * 设置
 * ------------------------------------------------------------------ */

/**
 * 取当前设置的**副本**，避免调用方直接改内部对象。
 *
 * @returns {{expressions: Record<string, boolean>, maxScenarios: number, supportLevel: 'auto' | 0 | 1 | 2, muted: boolean, voice: boolean, reducedMotion: boolean}}
 */
export function getSettings() {
  ensureLoaded();
  return {
    expressions: { ...settings.expressions },
    maxScenarios: settings.maxScenarios,
    supportLevel: settings.supportLevel,
    muted: settings.muted,
    voice: settings.voice,
    reducedMotion: settings.reducedMotion,
  };
}

/**
 * 判断某个表情 id 是否合法。
 *
 * @param {string} id
 * @returns {boolean}
 */
export function isExpressionId(id) {
  return EXPRESSION_IDS.includes(id);
}

/**
 * 开关某个表情。
 *
 * @param {string} id 表情 id（happy / surprised / sad / angry）
 * @param {boolean} enabled
 * @returns {boolean} 真正生效后的状态；id 非法时返回 false 且不修改
 */
export function setExpressionEnabled(id, enabled) {
  ensureLoaded();
  if (!isExpressionId(id)) return false;
  settings.expressions[id] = enabled === true;
  persistSettings();
  return settings.expressions[id];
}

/**
 * 取某个表情是否开启。
 *
 * @param {string} id
 * @returns {boolean}
 */
export function isExpressionEnabled(id) {
  ensureLoaded();
  return isExpressionId(id) ? settings.expressions[id] === true : false;
}

/**
 * 设置单次情景数量；只接受 3 / 4 / 5，其他值忽略。
 *
 * @param {number} count
 * @returns {number} 生效后的值
 */
export function setMaxScenarios(count) {
  ensureLoaded();
  if (!MAX_SCENARIO_CHOICES.includes(count)) return settings.maxScenarios;
  settings.maxScenarios = count;
  persistSettings();
  return settings.maxScenarios;
}

/**
 * 设置支持等级；只接受 'auto' / 0 / 1 / 2。
 *
 * @param {'auto' | 0 | 1 | 2} level
 * @returns {'auto' | 0 | 1 | 2} 生效后的值
 */
export function setSupportLevel(level) {
  ensureLoaded();
  const valid = level === 'auto' || level === 0 || level === 1 || level === 2;
  if (!valid) return settings.supportLevel;
  settings.supportLevel = level;
  persistSettings();
  return settings.supportLevel;
}

/**
 * 取当前静音状态。顶栏和设置页共用这一份，避免两处各存一个布尔。
 *
 * @returns {boolean}
 */
export function isMuted() {
  ensureLoaded();
  return settings.muted === true;
}

/**
 * 设置静音，并与顶栏同步（顶栏只读这里，不再自己存）。
 *
 * @param {boolean} muted
 * @returns {boolean} 生效后的状态
 */
export function setMuted(muted) {
  ensureLoaded();
  settings.muted = muted === true;
  persistSettings();
  return settings.muted;
}

/**
 * 取语音开关。默认开；关掉后只出字幕（字幕实现属于成员 E）。
 *
 * @returns {boolean}
 */
export function isVoiceEnabled() {
  ensureLoaded();
  return settings.voice === true;
}

/**
 * 设置语音开关。
 *
 * @param {boolean} enabled
 * @returns {boolean} 生效后的状态
 */
export function setVoiceEnabled(enabled) {
  ensureLoaded();
  settings.voice = enabled === true;
  persistSettings();
  return settings.voice;
}

/**
 * 取「减少动态」开关。默认关；关掉动画是家长的选择，不是装饰。
 *
 * @returns {boolean}
 */
export function isReducedMotion() {
  ensureLoaded();
  return settings.reducedMotion === true;
}

/**
 * 设置「减少动态」。
 *
 * @param {boolean} enabled
 * @returns {boolean} 生效后的状态
 */
export function setReducedMotion(enabled) {
  ensureLoaded();
  settings.reducedMotion = enabled === true;
  persistSettings();
  return settings.reducedMotion;
}

/* ------------------------------------------------------------------ *
 * 进度
 * ------------------------------------------------------------------ */

/**
 * 取进度副本。
 *
 * @returns {{stars: number, completedScenarios: number, expressionCards: number, sessions: number, lastUsedDate: string | null}}
 */
export function getProgress() {
  ensureLoaded();
  return { ...progress };
}

/**
 * 记录完成一个情景（任务四/五接入后使用）。
 *
 * @param {{stars?: number}} [delta]
 * @returns {void}
 */
export function recordScenarioDone(delta = {}) {
  ensureLoaded();
  progress.completedScenarios += 1;
  progress.stars += typeof delta.stars === 'number' && delta.stars > 0 ? delta.stars : 1;
  stampToday();
  persistProgress();
}

/**
 * 记录获得一张表情卡（任务四/五接入后使用）。
 *
 * @returns {void}
 */
export function recordEmotionDone() {
  ensureLoaded();
  progress.expressionCards += 1;
  progress.stars += 1;
  stampToday();
  persistProgress();
}

/** 记一次练习会话的开始。 */
export function recordSessionStart() {
  ensureLoaded();
  progress.sessions += 1;
  stampToday();
  persistProgress();
}

/**
 * 只写日期，不写时间戳：时间戳可以用来推断作息，属于不必要的信息。
 *
 * @returns {void}
 */
function stampToday() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  progress.lastUsedDate = `${now.getFullYear()}-${month}-${day}`;
}

/**
 * 清除练习记录：星星、完成数、表情卡、次数、最后使用日期归零。
 * **设置保持不动**，并且只删 progress 这一个 key（计划 §5.2）。
 *
 * @returns {void}
 */
export function clearProgress() {
  ensureLoaded();
  progress = normalizeProgress(DEFAULT_PROGRESS);
  persistProgress();
}

/**
 * 把设置恢复默认（不清进度）。测试与「重新开始」用。
 *
 * @returns {void}
 */
export function resetSettings() {
  ensureLoaded();
  settings = normalizeSettings(DEFAULT_SETTINGS);
  persistSettings();
}

/**
 * 设置与进度全部归零，同时清掉两个 key。测试用。
 *
 * @returns {void}
 */
export function resetAll() {
  loaded = true;
  settings = normalizeSettings(DEFAULT_SETTINGS);
  progress = normalizeProgress(DEFAULT_PROGRESS);
  removeKey(STORAGE_KEYS.settings);
  removeKey(STORAGE_KEYS.progress);
}

/**
 * 测试用：丢掉内存状态，下次访问重新从本机读。
 *
 * @returns {void}
 */
export function __reloadSettingsForTests() {
  loaded = false;
  settings = normalizeSettings(DEFAULT_SETTINGS);
  progress = normalizeProgress(DEFAULT_PROGRESS);
}
