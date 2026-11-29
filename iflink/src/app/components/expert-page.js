/**
 * 专家预约 / 留言页（/expert）—— **演示版，只在本机保存，不会发送**。
 *
 * 依据《本周开发收口计划》§5.3：
 *   - 页面顶部固定一条「演示版：只在本机保存，不会发送给治疗师」；
 *   - 提交前必须勾选「我知道这是演示版，不会发送给专家」；
 *   - 保存 / 复制 / 导出 JSON；不做真实网络请求，不接短信 / 邮件；
 *   - label、hint、错误提示、成功提示齐全，键盘可完成。
 *
 * 一处刻意的取舍：**不收集联系方式**。计划 §5.3 把「联系方式（否）」列为可选，
 * 但 §5.1 的存储规则写明「不存儿童姓名/学校/联系方式」；两条口径冲突时按更严格的
 * 执行 —— 收了却不存，比不收更糟，所以这里根本不提供这个输入框，并写明原因。
 */

import { el } from './dom.js';
import {
  EXPERT_TOPICS,
  MAX_EXPERT_ENTRIES,
  MAX_MESSAGE_LENGTH,
  expertEntriesToJson,
  expertEntriesToText,
  getSelectableDates,
  listExpertEntries,
  saveExpertEntry,
} from '../expert.js';
import { listRecords } from '../records.js';

/** 保存成功后的提示；跨一次重绘存在模块级。 */
let flashMessage = '';

/**
 * 复制文字到剪贴板（只在本机）。
 *
 * @param {string} text
 * @returns {Promise<boolean>}
 */
async function copyText(text) {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 非安全上下文 / 权限被拒：交给调用方提示「手动选中」。
  }
  return false;
}

/**
 * 建一个带 label + hint + 错误位的字段容器。
 *
 * @param {object} options
 * @param {string} options.id
 * @param {string} options.label
 * @param {string} [options.hint]
 * @param {HTMLElement} options.control
 * @param {string} [options.error]
 * @returns {{root: HTMLElement, errorBox: HTMLElement}}
 */
function buildField(options) {
  const errorBox = el('p', {
    className: 'field__error',
    id: `${options.id}-error`,
    role: 'alert',
    text: options.error ?? '',
  });
  const hint = options.hint
    ? el('p', { className: 'field__hint', id: `${options.id}-hint`, text: options.hint })
    : null;

  const root = el('div', { className: `field${options.error ? ' field--invalid' : ''}` }, [
    el('label', { className: 'field__label', for: options.id, text: options.label }),
    hint,
    options.control,
    errorBox,
  ]);
  return { root, errorBox };
}

/**
 * 建专家页。
 *
 * @param {object} options
 * @param {(path: string) => void} options.navigate
 * @returns {HTMLElement}
 */
export function createExpertView(options) {
  const { navigate } = options;
  const entries = listExpertEntries();
  const latestRecord = listRecords()[0];

  /* ---------------- 表单控件 ---------------- */

  const nicknameInput = el('input', {
    className: 'input',
    id: 'expert-nickname',
    name: 'nickname',
    type: 'text',
    maxlength: '12',
    autocomplete: 'off',
    'aria-describedby': 'expert-nickname-hint',
  });

  const topicSelect = el(
    'select',
    { className: 'input', id: 'expert-topic', name: 'topic', 'aria-describedby': 'expert-topic-error' },
    [
      el('option', { value: '', text: '请选择' }),
      ...EXPERT_TOPICS.map((topic) => el('option', { value: topic, text: topic })),
    ],
  );

  const dateOptions = getSelectableDates();
  const dateSelect = el(
    'select',
    { className: 'input', id: 'expert-date', name: 'preferredDate', 'aria-describedby': 'expert-date-error' },
    dateOptions.map((item) => el('option', { value: item.value, text: item.label })),
  );

  const counter = el('p', { className: 'field__hint', id: 'expert-message-count', text: `0 / ${MAX_MESSAGE_LENGTH}` });
  const messageInput = el('textarea', {
    className: 'input input--area',
    id: 'expert-message',
    name: 'message',
    rows: '5',
    maxlength: String(MAX_MESSAGE_LENGTH),
    'aria-describedby': `expert-message-hint expert-message-count expert-message-error`,
    onInput: (event) => {
      const length = String(event.target.value ?? '').length;
      counter.textContent = `${length} / ${MAX_MESSAGE_LENGTH}`;
    },
  });

  const summaryCheckbox = el('input', {
    className: 'check__box',
    id: 'expert-summary',
    name: 'summary',
    type: 'checkbox',
  });

  const confirmCheckbox = el('input', {
    className: 'check__box',
    id: 'expert-confirm',
    name: 'confirmed',
    type: 'checkbox',
    'aria-describedby': 'expert-confirm-error',
  });

  const status = el('p', { className: 'form__status', role: 'status', 'aria-live': 'polite', text: '' });

  const nicknameField = buildField({
    id: 'expert-nickname',
    label: '称呼（可不填）',
    hint: '不用写真名，更不要填孩子的姓名。',
    control: nicknameInput,
  });
  const topicField = buildField({ id: 'expert-topic', label: '想聊的主题', control: topicSelect });
  const dateField = buildField({ id: 'expert-date', label: '期望时间', control: dateSelect });
  const messageField = buildField({
    id: 'expert-message',
    label: '留言',
    hint: `最多 ${MAX_MESSAGE_LENGTH} 字。不要写孩子姓名、学校、住址或联系方式。`,
    control: messageInput,
  });

  const confirmError = el('p', {
    className: 'field__error',
    id: 'expert-confirm-error',
    role: 'alert',
    text: '',
  });

  /* ---------------- 提交 ---------------- */

  const submitButton = el('button', {
    className: 'btn btn--primary btn--large',
    type: 'submit',
    text: '保存到本机',
  });

  const form = el(
    'form',
    {
      className: 'form',
      noValidate: true,
      onSubmit: (event) => {
        event.preventDefault();
        const result = saveExpertEntry({
          nickname: nicknameInput.value,
          topic: topicSelect.value,
          preferredDate: dateSelect.value,
          message: messageInput.value,
          summary: summaryCheckbox.checked && latestRecord
            ? `${latestRecord.date} ${latestRecord.title}`
            : '',
        });

        for (const field of [topicField, dateField, messageField]) {
          field.errorBox.textContent = '';
          field.root.classList.remove('field--invalid');
        }
        confirmError.textContent = '';

        if (!confirmCheckbox.checked) {
          confirmError.textContent = '请先勾选下面这句确认，再保存。';
          confirmCheckbox.focus();
          return;
        }

        if (!result.ok) {
          if (result.errors.topic) {
            topicField.errorBox.textContent = result.errors.topic;
            topicField.root.classList.add('field--invalid');
          }
          if (result.errors.preferredDate) {
            dateField.errorBox.textContent = result.errors.preferredDate;
            dateField.root.classList.add('field--invalid');
          }
          if (result.errors.message) {
            messageField.errorBox.textContent = result.errors.message;
            messageField.root.classList.add('field--invalid');
          }
          status.textContent = '还有一项没填好，看看上面的提示。';
          return;
        }

        flashMessage = '已保存到本机。演示版不会发送给任何专家，您可以随时关掉这个页面。';
        navigate('/expert');
      },
    },
    [
      el('p', {
        className: 'banner banner--demo',
        text: '演示版：本页只在本机保存，不会发送给治疗师，也不是真实排班。',
      }),
      nicknameField.root,
      topicField.root,
      dateField.root,
      messageField.root,
      counter,
      latestRecord
        ? el('div', { className: 'check' }, [
            summaryCheckbox,
            el('label', { className: 'check__label', for: 'expert-summary', text: `附上最近一条记录摘要（${latestRecord.date}，不含身份信息）` }),
          ])
        : null,
      el('div', { className: 'check' }, [
        confirmCheckbox,
        el('label', {
          className: 'check__label',
          for: 'expert-confirm',
          text: '我知道这是演示版，不会发送给专家',
        }),
      ]),
      confirmError,
      el('div', { className: 'page__actions' }, [submitButton]),
      status,
      flashMessage
        ? el('p', { className: 'form__status', role: 'status', 'aria-live': 'polite', text: flashMessage })
        : null,
    ],
  );

  // 提示读一次就清掉，避免下次进来又看到「已保存」。
  flashMessage = '';

  /* ---------------- 已存的留言 ---------------- */

  const copyStatus = el('p', { className: 'form__status', role: 'status', 'aria-live': 'polite', text: '' });

  const savedArea =
    entries.length === 0
      ? el('p', { className: 'page__note', text: `还没有留言。最多可以保存 ${MAX_EXPERT_ENTRIES} 条。` })
      : el('div', { className: 'records' }, [
          el('ul', { className: 'record-list', 'aria-label': '已保存的留言' }, entries.map((entry, index) =>
            el('li', { className: 'record record--stack' }, [
              el('span', {
                className: 'record__meta',
                text: `第 ${entries.length - index} 条 · ${entry.createdAt} · ${entry.topic} · 期望 ${entry.preferredDate}`,
              }),
              el('span', { className: 'record__title', text: entry.nickname === '' ? '（未署名）' : entry.nickname }),
              el('span', { className: 'record__meta', text: entry.message }),
              entry.summary === ''
                ? null
                : el('span', { className: 'record__meta', text: `记录摘要：${entry.summary}` }),
            ]),
          )),
          el('p', { className: 'records__count', text: `共 ${entries.length} 条${entries.length >= MAX_EXPERT_ENTRIES ? '（已达上限，新的会挤掉最旧的一条）' : ''}` }),
          el('div', { className: 'page__actions page__actions--wrap' }, [
            el('button', {
              className: 'btn btn--primary',
              type: 'button',
              text: '复制文字',
              onClick: async () => {
                const ok = await copyText(expertEntriesToText());
                copyStatus.textContent = ok
                  ? '已复制。内容只在本机生成，不含姓名、学校、联系方式。'
                  : '这台设备不允许自动复制，请展开下面的内容手动选中。';
              },
            }),
            el('button', {
              className: 'btn btn--ghost',
              type: 'button',
              text: '导出 JSON',
              onClick: () => {
                downloadJson(expertEntriesToJson());
                copyStatus.textContent = '已生成 JSON 文件，保存在你选择的文件夹里。';
              },
            }),
          ]),
          copyStatus,
          el('details', { className: 'details' }, [
            el('summary', { className: 'details__summary', text: '看看会复制哪些字' }),
            el('pre', { className: 'details__body', text: expertEntriesToText() }),
          ]),
        ]);

  return el('section', { className: 'page page--expert' }, [
    el('h2', { className: 'page__heading', text: '专家留言' }),
    el('p', {
      className: 'page__lead',
      text: '把想问的问题先记在这里，面诊时给治疗师看。本页不会发送任何内容。',
    }),
    form,
    el('h3', { className: 'section__title', text: '已保存的留言' }),
    savedArea,
    el('p', {
      className: 'page__note',
      text: '为什么没有「联系方式」这一栏：本应用不收集任何身份信息，所以也不提供这个输入框。',
    }),
    el('div', { className: 'page__actions' }, [
      el('button', {
        className: 'btn btn--ghost btn--large',
        type: 'button',
        text: '回到主页',
        onClick: () => navigate('/home'),
      }),
    ]),
  ]);
}

/**
 * 触发一次本地下载。用 Blob + object URL，**不发网络请求**。
 *
 * @param {string} text
 * @returns {void}
 */
function downloadJson(text) {
  try {
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'xiaobu-expert-demo.json';
    anchor.click();
    URL.revokeObjectURL(url);
  } catch {
    // 浏览器不支持下载时不崩：页面上仍有「复制文字」与可展开的原文。
  }
}
