/**
 * 练习记录 —— 最近 30 条，给家长看，也能复制给治疗师。
 *
 * 依据《本周开发收口计划》§5.1 / §5.2：
 *   每条只存：日期、情景 id/标题、对错、是否用提示、星星。
 *   上限 30 条，超过丢最旧；可清除（二次确认在界面层）；可复制文字摘要。
 *
 * 白名单写死在这里：调用方多传的字段（姓名、学校、备注、原始画面……）进不来，
 * 这不是「过滤」，是「根本不存在这条路」。
 *
 * 措辞纪律：选错记 `correct: false`，但对家长的摘要里不出现「错/失败」，
 * 只写「选了另一个」；复制给治疗师的文字同样不带评价性词汇。
 */

import { MAX_RECORDS, STORAGE_KEYS, readRaw, writeRaw, removeKey } from './storage.js';

export { MAX_RECORDS };

/**
 * @typedef {object} PracticeRecord
 * @property {string} date 只到日（YYYY-MM-DD），不存时间戳
 * @property {string} scenarioId 情景 id
 * @property {string} title 情景标题（截断到 24 字）
 * @property {boolean} correct 是否一次选对
 * @property {boolean} hintUsed 这次是否用过提示
 * @property {number} stars 这次得到的星星
 */

/** 标题最多留 24 字，够家长认出是哪个情景，又不至于把长句塞进存储。 */
const MAX_TITLE_LENGTH = 24;

/** id 最多留 40 字。 */
const MAX_ID_LENGTH = 40;

/**
 * 把任意输入裁成一条合法记录；字段不全就返回 null（宁可不记，也不记半条）。
 *
 * @param {unknown} input
 * @returns {PracticeRecord | null}
 */
function normalizeRecord(input) {
  if (typeof input !== 'object' || input === null) return null;
  const source = /** @type {Record<string, unknown>} */ (input);

  const scenarioId = typeof source.scenarioId === 'string' ? source.scenarioId.trim() : '';
  if (scenarioId === '') return null;

  const rawTitle = typeof source.title === 'string' ? source.title.trim() : '';
  const title = rawTitle === '' ? '未命名情景' : rawTitle.slice(0, MAX_TITLE_LENGTH);

  return {
    date: normalizeDate(source.date),
    scenarioId: scenarioId.slice(0, MAX_ID_LENGTH),
    title,
    correct: source.correct === true,
    hintUsed: source.hintUsed === true,
    stars:
      Number.isSafeInteger(source.stars) && source.stars >= 0 && source.stars <= 5
        ? Number(source.stars)
        : 0,
  };
}

/**
 * 日期只接受合法日期；不传就用今天（只到日，不写时间）。
 *
 * @param {unknown} value
 * @returns {string}
 */
function normalizeDate(value) {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parsed = new Date(`${value}T00:00:00`);
    if (!Number.isNaN(parsed.getTime())) return value;
  }
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * 读全部记录（内部按最旧→最新存）。
 *
 * @returns {PracticeRecord[]}
 */
function readAll() {
  const raw = readRaw(STORAGE_KEYS.records);
  if (!Array.isArray(raw)) return [];
  const list = [];
  for (const item of raw) {
    const record = normalizeRecord(item);
    if (record !== null) list.push(record);
  }
  return list.slice(-MAX_RECORDS);
}

/**
 * 写全部记录，并在写入前再裁一次上限。
 *
 * @param {PracticeRecord[]} list
 * @returns {void}
 */
function writeAll(list) {
  writeRaw(STORAGE_KEYS.records, list.slice(-MAX_RECORDS));
}

/**
 * 追加一条练习记录；超过 30 条自动丢最旧。
 *
 * @param {{scenarioId: string, title?: string, correct?: boolean, hintUsed?: boolean, stars?: number, date?: string}} input
 * @returns {PracticeRecord | null} 真正写进去的记录；输入不合法返回 null
 */
export function addRecord(input) {
  const record = normalizeRecord(input);
  if (record === null) return null;
  const list = readAll();
  list.push(record);
  writeAll(list);
  return record;
}

/**
 * 取记录，**最新在前**，直接给页面渲染用。
 *
 * @returns {PracticeRecord[]}
 */
export function listRecords() {
  return readAll().reverse();
}

/**
 * 记录条数。
 *
 * @returns {number}
 */
export function countRecords() {
  return readAll().length;
}

/**
 * 清空练习记录 —— 只删 xiaobu.records.v1，不动设置和进度。
 *
 * @returns {void}
 */
export function clearRecords() {
  removeKey(STORAGE_KEYS.records);
}

/**
 * 生成「复制给治疗师」的纯文字摘要。
 *
 * 规则：
 *   - 只含日期、情景、是否用提示、星星；
 *   - 不写「错误/失败」，选错写「选了另一个」；
 *   - 不含任何身份信息，也不含设备信息。
 *
 * @returns {string}
 */
export function recordsToText() {
  const list = listRecords();
  if (list.length === 0) {
    return '练习记录：还没有记录。\n（本应用只在本机保存，不采集儿童姓名、学校等身份信息。）';
  }
  const lines = list.map((record) => {
    const choice = record.correct ? '一次选对' : '选了另一个';
    const hint = record.hintUsed ? '用了提示' : '没用提示';
    return `- ${record.date}｜${record.title}｜${choice}｜${hint}｜星星 ${record.stars}`;
  });
  return [
    `练习记录（最近 ${list.length} 条，最新在前）：`,
    ...lines,
    '（本应用只在本机保存，不采集儿童姓名、学校等身份信息。）',
  ].join('\n');
}

/**
 * 测试用：把存储里的记录按白名单再洗一遍（模拟「别人手改过 localStorage」）。
 *
 * @returns {void}
 */
export function __normalizeStoredRecordsForTests() {
  writeAll(readAll());
}
