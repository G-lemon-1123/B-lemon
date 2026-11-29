/**
 * 专家预约 / 留言 —— **只在本机演示，不会发送给任何人**。
 *
 * 依据《本周开发收口计划》§5.3：页面顶部固定一条「演示版：只在本机保存，
 * 不会发送给治疗师」，提交前必须勾选确认；保存/复制/导出 JSON；不做真实请求。
 *
 * 关于「联系方式」字段的取舍（写下来免得后来人以为漏了）：
 *   计划 §5.3 把「联系方式（否）」列为可选字段，但 §5.1 的存储规则同时写明
 *   「不存儿童姓名/学校/联系方式」。两条口径冲突时按更严格的执行：
 *   **本页不收集、也不保存联系方式**，界面上用一句人话说明为什么。
 *   不做「收了但不存」的假动作 —— 家长填了却消失，比不填更糟。
 *
 * 上限 20 条；昵称可选；留言最多 300 字；期望时间只能在未来 7 天里选。
 * 本文件不引用任何外部资源，也不发网络请求（计划 §5.3「不做真实网络请求」）。
 */

import { MAX_EXPERT_ENTRIES, STORAGE_KEYS, readRaw, writeRaw, removeKey } from './storage.js';

export { MAX_EXPERT_ENTRIES };

/** 可选的留言主题。与计划 §5.3 的举例保持一致。 */
export const EXPERT_TOPICS = Object.freeze(['情景选择', '情绪练习', '使用记录', '其他']);

/** 留言最大长度（计划 §5.3：最多 300 字）。 */
export const MAX_MESSAGE_LENGTH = 300;

/** 昵称最大长度；不要求真名。 */
const MAX_NICKNAME_LENGTH = 12;

/** 记录摘要最多带一句。 */
const MAX_SUMMARY_LENGTH = 80;

/**
 * @typedef {object} ExpertEntry
 * @property {string} nickname 昵称，可为空字符串
 * @property {string} topic 主题
 * @property {string} preferredDate 期望时间（YYYY-MM-DD，未来 7 天内）
 * @property {string} message 留言
 * @property {string} summary 可选的记录摘要（一句话）
 * @property {string} createdAt 创建时间（YYYY-MM-DD HH:mm，本机时间）
 */

/* ------------------------------------------------------------------ *
 * 日期工具
 * ------------------------------------------------------------------ */

/**
 * 把 Date 格式化成只到日的字符串。
 *
 * @param {Date} date
 * @returns {string}
 */
function toDateString(date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * 未来 7 天（含今天），给「期望时间」下拉用。
 *
 * @param {Date} [today] 便于测试注入
 * @returns {Array<{value: string, label: string}>}
 */
export function getSelectableDates(today = new Date()) {
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const list = [];
  for (let offset = 0; offset < 7; offset += 1) {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
    const value = toDateString(day);
    const label = offset === 0 ? `今天（${value}）` : `${weekdays[day.getDay()]}（${value}）`;
    list.push({ value, label });
  }
  return list;
}

/**
 * 期望时间是否落在可选区间内。手改 localStorage 也绕不过这一关。
 *
 * @param {unknown} value
 * @param {Date} [today]
 * @returns {boolean}
 */
export function isSelectableDate(value, today = new Date()) {
  if (typeof value !== 'string') return false;
  return getSelectableDates(today).some((item) => item.value === value);
}

/* ------------------------------------------------------------------ *
 * 校验
 * ------------------------------------------------------------------ */

/**
 * 校验表单。错误信息是给人看的一句话，不是字段名。
 *
 * @param {Record<string, unknown>} input
 * @param {Date} [today]
 * @returns {{ok: boolean, errors: Record<string, string>, value: ExpertEntry | null}}
 */
export function validateExpertEntry(input, today = new Date()) {
  const source = typeof input === 'object' && input !== null ? input : {};
  /** @type {Record<string, string>} */
  const errors = {};

  const rawNickname = typeof source.nickname === 'string' ? source.nickname.trim() : '';
  const nickname = rawNickname.slice(0, MAX_NICKNAME_LENGTH);

  const topic = typeof source.topic === 'string' ? source.topic.trim() : '';
  if (!EXPERT_TOPICS.includes(topic)) errors.topic = '请选择一个主题。';

  const preferredDate = typeof source.preferredDate === 'string' ? source.preferredDate : '';
  if (!isSelectableDate(preferredDate, today)) {
    errors.preferredDate = '请从未来 7 天里选一个时间。';
  }

  const rawMessage = typeof source.message === 'string' ? source.message.trim() : '';
  if (rawMessage === '') {
    errors.message = '请写一句想在留言里说的话。';
  } else if (rawMessage.length > MAX_MESSAGE_LENGTH) {
    errors.message = `留言最多 ${MAX_MESSAGE_LENGTH} 字，现在 ${rawMessage.length} 字。`;
  }

  const rawSummary = typeof source.summary === 'string' ? source.summary.trim() : '';
  const summary = rawSummary.replace(/\s+/g, ' ').slice(0, MAX_SUMMARY_LENGTH);

  if (Object.keys(errors).length > 0) return { ok: false, errors, value: null };

  return {
    ok: true,
    errors,
    value: { nickname, topic, preferredDate, message: rawMessage.slice(0, MAX_MESSAGE_LENGTH), summary, createdAt: nowStamp() },
  };
}

/**
 * 创建时间：到分钟即可，不取秒和毫秒（多出来的精度没有用途）。
 *
 * @returns {string}
 */
function nowStamp() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${toDateString(now)} ${hh}:${mm}`;
}

/* ------------------------------------------------------------------ *
 * 读写
 * ------------------------------------------------------------------ */

/**
 * 读全部条目（内部按最旧→最新存），逐条走白名单。
 *
 * @returns {ExpertEntry[]}
 */
function readAll() {
  const raw = readRaw(STORAGE_KEYS.expert);
  if (!Array.isArray(raw)) return [];
  const list = [];
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) continue;
    const source = /** @type {Record<string, unknown>} */ (item);
    if (typeof source.message !== 'string' || source.message === '') continue;
    list.push({
      nickname: typeof source.nickname === 'string' ? source.nickname.slice(0, MAX_NICKNAME_LENGTH) : '',
      topic: EXPERT_TOPICS.includes(source.topic) ? source.topic : '其他',
      preferredDate: typeof source.preferredDate === 'string' ? source.preferredDate : '',
      message: source.message.slice(0, MAX_MESSAGE_LENGTH),
      summary: typeof source.summary === 'string' ? source.summary.slice(0, MAX_SUMMARY_LENGTH) : '',
      createdAt: typeof source.createdAt === 'string' ? source.createdAt : '',
    });
  }
  return list.slice(-MAX_EXPERT_ENTRIES);
}

/**
 * 写全部条目，写入前再裁一次上限。
 *
 * @param {ExpertEntry[]} list
 * @returns {void}
 */
function writeAll(list) {
  writeRaw(STORAGE_KEYS.expert, list.slice(-MAX_EXPERT_ENTRIES));
}

/**
 * 保存一条预约/留言。**只在填了必填项时才写**，不合法直接返回错误，不写半条。
 *
 * @param {Record<string, unknown>} input
 * @param {Date} [today] 便于测试注入
 * @returns {{ok: boolean, errors: Record<string, string>, entry: ExpertEntry | null}}
 */
export function saveExpertEntry(input, today = new Date()) {
  const checked = validateExpertEntry(input, today);
  if (!checked.ok || checked.value === null) {
    return { ok: false, errors: checked.errors, entry: null };
  }
  const list = readAll();
  list.push(checked.value);
  writeAll(list);
  return { ok: true, errors: {}, entry: checked.value };
}

/**
 * 取条目，最新在前。
 *
 * @returns {ExpertEntry[]}
 */
export function listExpertEntries() {
  return readAll().reverse();
}

/**
 * 条数。
 *
 * @returns {number}
 */
export function countExpertEntries() {
  return readAll().length;
}

/**
 * 清空（演示环境里「家长想抹掉自己填的东西」时用；界面需二次确认）。
 *
 * @returns {void}
 */
export function clearExpertEntries() {
  removeKey(STORAGE_KEYS.expert);
}

/**
 * 生成「导出 JSON」的文本。字段固定，不含任何身份信息。
 *
 * @returns {string}
 */
export function expertEntriesToJson() {
  const payload = {
    kind: 'xiaobu.expert.demo',
    note: '演示数据：只在本机保存，没有发送给任何专家。',
    entries: listExpertEntries(),
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * 生成「复制」用的纯文字。
 *
 * @returns {string}
 */
export function expertEntriesToText() {
  const list = listExpertEntries();
  if (list.length === 0) return '还没有留言。（演示版：这些内容只在本机，不会发送给专家。）';
  return [
    '专家留言（演示版：只在本机保存，不会发送给治疗师）：',
    ...list.map((entry, index) => {
      const who = entry.nickname === '' ? '未署名' : entry.nickname;
      const head = `${index + 1}. ${entry.createdAt}｜${who}｜${entry.topic}｜期望 ${entry.preferredDate}`;
      const body = `   留言：${entry.message}`;
      return entry.summary === '' ? `${head}\n${body}` : `${head}\n${body}\n   记录摘要：${entry.summary}`;
    }),
  ].join('\n');
}
