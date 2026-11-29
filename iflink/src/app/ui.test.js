/**
 * UI 回归测试：把 UI-AUDIT.md 里「已修好」的那几条钉住，防止以后改回去。
 *
 * 运行方式：node --test --experimental-test-isolation=none src/app/ui.test.js
 * （门禁是 glob，会自动包含本文件）
 *
 * 这里只做**静态**断言：tokens 唯一、无外部资源、焦点环用对颜色、正文不小于 16px、
 * 动画时长只有三档、减少动态两套都在。真实对比度是算出来的（见 UI-AUDIT.md §2），
 * 浏览器渲染效果仍要人工看。
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const HTML = readFileSync(new URL('../../demo/shell.html', import.meta.url), 'utf8');

/** 取 :root 块（第一个 `:root {` 到配对的 `}`）。 */
function rootBlock() {
  const start = HTML.indexOf(':root {');
  assert.notEqual(start, -1, '找不到 :root');
  return HTML.slice(start, HTML.indexOf('}', start) + 1);
}

/** 取某个选择器块的内容（按行首锚定，避免 `.input` 命中 `.field--invalid > .input`）。 */
function blockBody(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`^\\s*${escaped}\\s*\\{([^}]*)\\}`, 'm');
  const match = HTML.match(pattern);
  assert.ok(match, `找不到选择器 ${selector}`);
  return match[1];
}

test(':root 只有一套 tokens', () => {
  const matches = HTML.match(/^\s*:root\s*\{/gm) ?? [];
  assert.equal(matches.length, 1, `:root 出现了 ${matches.length} 次，会变成两套视觉`);
});

test(':root 之外没有硬编码颜色（全走 token）', () => {
  const root = rootBlock();
  const outside = HTML.replace(root, '');
  const hits = outside.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [];
  assert.deepEqual(hits, [], `这些颜色没走 token：${hits.join(' ')}`);
});

test('没有任何外部资源（CDN / 外链字体 / 远程样式）', () => {
  assert.doesNotMatch(HTML, /(?:src|href)\s*=\s*["']https?:\/\//, '出现了外部 src/href');
  assert.doesNotMatch(HTML, /@import\s+url\(/i, '出现了 @import');
  assert.doesNotMatch(HTML, /url\(\s*["']?https?:/i, '出现了远程 url()');
});

test('焦点环用 --color-focus，不用主色（主色按钮上等于隐形）', () => {
  const body = blockBody(':focus-visible');
  assert.match(body, /outline:\s*3px solid var\(--color-focus\)/);
  assert.doesNotMatch(body, /var\(--primary\)/, '焦点环又用回主色了');
  assert.match(body, /outline-offset:\s*2px/);
  assert.match(body, /box-shadow:\s*0 0 0 2px var\(--color-surface\)/, '缺少把焦点环与控件隔开的 halo');
});

test('家长/孩子要读的正文不小于 16px', () => {
  for (const selector of [
    '.page__note',
    '.privacy__list',
    '.privacy__body',
    '.settings__row-hint',
    '.field__hint',
    '.field__error',
    '.record__meta',
    '.banner',
  ]) {
    const body = blockBody(selector);
    const size = body.match(/font-size:\s*(\d+(?:\.\d+)?)px/);
    assert.ok(size, `${selector} 没有字号`);
    assert.ok(
      Number(size[1]) >= 16,
      `${selector} 的字号是 ${size[1]}px，低于 16px（正文门槛）`,
    );
  }
});

test('动画时长只有 120 / 180 / 240ms（外加减少动态的 1ms、加载转圈的 1600ms）', () => {
  // 三个过渡档位 + 减少动态的 1ms + 唯一的环境型动画（加载转圈）。
  // 环境型动画必须走 --duration-ambient，不许在别处手写秒数。
  const allowed = new Set(['1ms', '120ms', '180ms', '240ms', '1600ms']);
  const found = HTML.match(/\b\d+(?:\.\d+)?m?s\b/g) ?? [];
  for (const value of found) {
    assert.ok(allowed.has(value), `出现了非标准时长 ${value}`);
  }
  assert.doesNotMatch(HTML, /\b0?\.\d+s\b/, '出现了以秒为单位的时长，应该走 --duration-* token');
});

test('减少动态有两套：系统偏好 + 家长开关', () => {
  assert.match(HTML, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(HTML, /\.reduce-motion \*/);
});

test('输入框边框用 --color-line-input（控件边界要 ≥3:1）', () => {
  const body = blockBody('.input');
  assert.match(body, /border:\s*1px solid var\(--color-line-input\)/);
});

test('只用系统字体：只有一处 font-family，且不含远程字体', () => {
  const declarations = HTML.match(/font-family/g) ?? [];
  assert.equal(declarations.length, 1, `font-family 出现了 ${declarations.length} 次`);
  assert.doesNotMatch(HTML, /fonts\.googleapis|typekit|fontawesome/i);
});
