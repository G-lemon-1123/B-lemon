/**
 * 练习记录页（/records）—— 家长看「最近练了什么」，也能复制给治疗师。
 *
 * 依据《本周开发收口计划》§5.2：
 *   - 每次情景作答写一条；显示「日期 + 情景 + 对/错 + 是否用提示 + 星星」；
 *   - 复制给治疗师只复制文字摘要，不含身份信息，复制后有明确提示；
 *   - 清除要二次确认，清完显示「记录已清除，设置保留」。
 *
 * 措辞纪律：对家长不写「错误/失败」，选错写「选了另一个」；不出现得分、能力值。
 */

import { el } from './dom.js';
import { MAX_RECORDS, clearRecords, countRecords, listRecords, recordsToText } from '../records.js';

/** 「清除」的二次确认状态。页面重绘会丢掉局部变量，所以放模块级。 */
let pendingClearConfirm = false;

/** 清除成功后的提示；跨一次重绘存在模块级，读完即清。 */
let flashMessage = '';

/** 进页面时复位，避免上次没点完的确认留在这次。 */
export function resetRecordsClearConfirm() {
  pendingClearConfirm = false;
  flashMessage = '';
}

/**
 * 复制文字。**只在本机**，不发网络请求。
 *
 * @param {string} text
 * @returns {Promise<boolean>} 是否复制成功
 */
async function copyText(text) {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 权限被拒 / 非安全上下文：退回「手动选中」的提示。
  }
  return false;
}

/**
 * 一行记录。
 *
 * @param {import('../records.js').PracticeRecord} record
 * @returns {HTMLElement}
 */
function buildRow(record) {
  const choice = record.correct ? '一次选对' : '选了另一个';
  const hint = record.hintUsed ? '用了提示' : '没用提示';
  return el('li', { className: 'record' }, [
    el('span', { className: 'record__date', text: record.date }),
    el('span', { className: 'record__title', text: record.title }),
    el('span', { className: 'record__meta', text: `${choice} · ${hint} · 星星 ${record.stars}` }),
  ]);
}

/**
 * 建练习记录页。
 *
 * @param {object} options
 * @param {(path: string) => void} options.navigate
 * @returns {HTMLElement}
 */
export function createRecordsView(options) {
  const { navigate } = options;
  const records = listRecords();
  const total = countRecords();
  const summary = recordsToText();

  // 读完即清：下次进来不该再看到上一次的「已清除」。
  const flash = flashMessage;
  flashMessage = '';

  /** 复制结果提示；成功后由这里就地更新，不整页重绘。 */
  const status = el('p', { className: 'form__status', role: 'status', 'aria-live': 'polite', text: '' });

  const copyButton = el('button', {
    className: 'btn btn--primary',
    type: 'button',
    text: '复制给治疗师',
    onClick: async () => {
      const ok = await copyText(summary);
      status.textContent = ok
        ? '已复制。可以直接粘贴给治疗师，内容不含姓名、学校等信息。'
        : '这台设备不允许自动复制。请展开下面「看看会复制哪些字」，手动选中复制。';
    },
  });

  const clearArea = pendingClearConfirm
    ? el('div', { className: 'confirm' }, [
        el('p', {
          className: 'confirm__text',
          text: `确认清除这 ${total} 条练习记录吗？清除后不能恢复，设置会保留。`,
        }),
        el('div', { className: 'confirm__actions' }, [
          el('button', {
            className: 'btn btn--danger',
            type: 'button',
            text: '确认清除',
            onClick: () => {
              clearRecords();
              pendingClearConfirm = false;
              // 列表必须跟着重绘，否则会留着已经删掉的记录。
              flashMessage = '记录已清除，设置保留。';
              navigate('/records');
            },
          }),
          el('button', {
            className: 'btn btn--ghost',
            type: 'button',
            text: '取消',
            onClick: () => {
              pendingClearConfirm = false;
              navigate('/records');
            },
          }),
        ]),
      ])
    : el('button', {
        className: 'btn btn--ghost',
        type: 'button',
        text: '清除练习记录',
        onClick: () => {
          pendingClearConfirm = true;
          navigate('/records');
        },
      });

  return el('section', { className: 'page page--records' }, [
    el('h2', { className: 'page__heading', text: '练习记录' }),
    el('p', {
      className: 'page__lead',
      text: `最近 ${MAX_RECORDS} 条练习保存在这台设备的浏览器里，不上传、不同步。`,
    }),

    records.length === 0
      ? el('div', { className: 'empty' }, [
          el('p', { className: 'empty__title', text: '还没有练习记录。' }),
          el('p', {
            className: 'empty__hint',
            text: '做过一次情景练习后，这里会显示日期、情景和星星。',
          }),
          el('button', {
            className: 'btn btn--primary btn--large',
            type: 'button',
            text: '去做一次练习',
            onClick: () => navigate('/scenario'),
          }),
        ])
      : el('div', { className: 'records' }, [
          el('ul', { className: 'record-list', 'aria-label': '练习记录' }, records.map(buildRow)),
          el('p', {
            className: 'records__count',
            text: `共 ${total} 条${total >= MAX_RECORDS ? `（已达上限，新的会挤掉最旧的一条）` : ''}`,
          }),
        ]),

    el('div', { className: 'page__actions page__actions--wrap' }, [
      records.length === 0 ? null : copyButton,
      records.length === 0 ? null : clearArea,
    ]),

    status,

    flash
      ? el('p', {
          className: 'form__status',
          role: 'status',
          'aria-live': 'polite',
          'data-tone': 'done',
          text: flash,
        })
      : null,

    records.length === 0
      ? null
      : el('details', { className: 'details' }, [
          el('summary', { className: 'details__summary', text: '看看会复制哪些字' }),
          el('pre', { className: 'details__body', text: summary }),
        ]),

    el('p', {
      className: 'page__note',
      text: '这些记录只在本机，不会自动发给任何人；换一台设备、清浏览器数据后就看不到了。',
    }),

    el('div', { className: 'page__actions' }, [
      el('button', {
        className: 'btn btn--ghost btn--large',
        type: 'button',
        text: '回到家长角',
        onClick: () => navigate('/parent'),
      }),
    ]),
  ]);
}
