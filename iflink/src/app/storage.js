/**
 * 本地存储的唯一入口 —— 四个版本化 key，全部走这里。
 *
 * 依据《本周开发收口计划》§5.1：只许存「设置 / 进度 / 练习记录 / 专家预约留言」，
 * 四个 key 各自独立，互不影响：
 *   xiaobu.settings.v1  表情开关、单次情景数量、支持等级、静音、语音、减少动态
 *   xiaobu.progress.v1  星星、完成情景数、表情卡、练习次数、最后使用日期
 *   xiaobu.records.v1   最近 30 条练习记录（日期、情景、对错、是否用提示、星星）
 *   xiaobu.expert.v1    预约/留言，最多 20 条
 *
 * 三条硬规则：
 *   1. 只存允许字段 —— 白名单在各自领域模块（settings/records/expert）里做，
 *      本文件只负责「版本号 + JSON 安全 + 失败兜底」，不判断业务含义。
 *   2. 读失败 / 写满 / 隐私模式 / 无 window 一律不崩：退回内存，页面照常能用，
 *      并通过 onStorageIssue 给一句人话提示（不弹窗、不打断孩子）。
 *   3. 绝不存身份信息：原始画面、手部/人脸关键点、姓名、生日、学校、联系方式
 *      在领域模块的白名单里就已经被挡掉了，本文件不做「顺便存点别的」。
 *
 * 说明：本文件不引用任何外部资源，也不发网络请求。
 */

/** 四个存储 key。改 key 等于让老数据失效，必须同步升 STORAGE_VERSION。 */
export const STORAGE_KEYS = Object.freeze({
  settings: 'xiaobu.settings.v1',
  progress: 'xiaobu.progress.v1',
  records: 'xiaobu.records.v1',
  expert: 'xiaobu.expert.v1',
});

/** 信封版本号。结构变了就 +1，读旧版本时回默认值而不是崩。 */
export const STORAGE_VERSION = 1;

/** 练习记录上限（计划 §5.1：超过 30 条丢最旧）。 */
export const MAX_RECORDS = 30;

/** 专家预约/留言上限（计划 §5.1：最多 20 条）。 */
export const MAX_EXPERT_ENTRIES = 20;

/* ------------------------------------------------------------------ *
 * 运行环境探测：浏览器 / Node 测试 / 隐私模式
 * ------------------------------------------------------------------ */

/**
 * null 表示还没探测过。探测一次后缓存，避免每次读写都 try。
 *
 * @type {boolean | null}
 */
let persistent = null;

/** 退回内存模式后，各 key 的数据放这里，页面这一次仍然能用。 */
const memoryStore = new Map();

/** 每个会话只打扰用户一次。 */
let issueNotified = false;

/** @type {Array<(message: string) => void>} */
const issueListeners = [];

/**
 * 取 localStorage；拿不到（Node、隐私模式、被禁用）返回 null。
 *
 * @returns {Storage | null}
 */
function getBackend() {
  if (persistent === false) return null;
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      persistent = false;
      return null;
    }
    // 真写一次再删掉：有些浏览器 localStorage 存在但写入抛异常。
    const probeKey = 'xiaobu.probe.v1';
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    persistent = true;
    return window.localStorage;
  } catch {
    persistent = false;
    return null;
  }
}

/**
 * 当前是否真的落盘。页面可据此选择文案（「存在本机」还是「只在本次打开有效」）。
 *
 * @returns {'local' | 'memory'}
 */
export function getStorageMode() {
  return getBackend() === null ? 'memory' : 'local';
}

/**
 * 订阅「存储用不了」的一次性提示。
 *
 * @param {(message: string) => void} listener
 * @returns {() => void} 取消订阅
 */
export function onStorageIssue(listener) {
  issueListeners.push(listener);
  return () => {
    const index = issueListeners.indexOf(listener);
    if (index >= 0) issueListeners.splice(index, 1);
  };
}

/**
 * 通知一次「存储降级」。同一会话只通知一次，避免家长反复看到同一句话。
 *
 * @param {string} message
 * @returns {void}
 */
function notifyIssue(message) {
  if (issueNotified) return;
  issueNotified = true;
  for (const listener of issueListeners) {
    try {
      listener(message);
    } catch {
      // 提示本身失败不能影响页面功能。
    }
  }
}

/* ------------------------------------------------------------------ *
 * 读写
 * ------------------------------------------------------------------ */

/**
 * 读一个 key 并校验信封。
 *
 * 返回 null 的四种情况：没有这个 key、JSON 坏了、不是我们的信封、版本对不上。
 * 四种情况一视同仁回默认值 —— 老数据 / 手改的数据都不该让页面崩。
 *
 * @param {string} key 取 STORAGE_KEYS 里的值
 * @returns {unknown} 信封里的 data，或 null
 */
function readEnvelope(key) {
  const backend = getBackend();
  let raw = null;
  if (backend !== null) {
    try {
      raw = backend.getItem(key);
    } catch {
      notifyIssue('这台设备不让保存设置，本次的调整只在当前页面有效。');
      raw = null;
    }
  }
  // 落盘读写失败时，内存副本是最后的兜底。
  if (raw === null || raw === undefined) {
    raw = memoryStore.has(key) ? memoryStore.get(key) : null;
  }
  if (raw === null || raw === undefined) return null;
  try {
    const parsed = JSON.parse(raw);
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      Array.isArray(parsed) ||
      parsed.v !== STORAGE_VERSION ||
      !Object.hasOwn(parsed, 'data')
    ) {
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

/**
 * 写一个 key。失败就退回内存，并通知一次。
 *
 * @param {string} key
 * @param {unknown} data 必须是能被 JSON 序列化的纯数据
 * @returns {boolean} 是否真的落盘
 */
function writeEnvelope(key, data) {
  const payload = JSON.stringify({ v: STORAGE_VERSION, data });
  const backend = getBackend();
  memoryStore.set(key, payload);
  if (backend === null) {
    notifyIssue('这台设备不让保存设置，本次的调整只在当前页面有效。');
    return false;
  }
  try {
    backend.setItem(key, payload);
    return true;
  } catch {
    notifyIssue('这台设备不让保存设置，本次的调整只在当前页面有效。');
    return false;
  }
}

/**
 * 读某个 key 的原始数据；不存在或坏了返回 null。
 *
 * @param {string} key
 * @returns {unknown}
 */
export function readRaw(key) {
  return readEnvelope(key);
}

/**
 * 写入某个 key 的原始数据。领域模块负责先做白名单裁剪。
 *
 * @param {string} key
 * @param {unknown} data
 * @returns {boolean}
 */
export function writeRaw(key, data) {
  return writeEnvelope(key, data);
}

/**
 * 删掉某个 key（只影响这一个 key）。
 *
 * @param {string} key
 * @returns {void}
 */
export function removeKey(key) {
  memoryStore.delete(key);
  const backend = getBackend();
  if (backend === null) return;
  try {
    backend.removeItem(key);
  } catch {
    // 删不掉也不该崩：下次读到坏数据会自动回默认值。
  }
}

/**
 * 测试用：把探测结果、内存数据和「已提示过」标记全部复位。
 *
 * @returns {void}
 */
export function __resetStorageForTests() {
  memoryStore.clear();
  persistent = null;
  issueNotified = false;
  issueListeners.length = 0;
}
