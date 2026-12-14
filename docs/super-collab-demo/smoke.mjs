/* 静态演示冒烟验证：用 jsdom 加载 index.html，注入 engine.js 与 app.js，
   通过 window.SuperCollabDemo 驱动状态，断言四大 UI 区域均被渲染。 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const read = (name) => readFileSync(join(here, name), 'utf8');

const html = read('index.html');
const engineJs = read('engine.js');
const appJs = read('app.js');

const dom = new JSDOM(html, {
  runScripts: 'outside-only',
  url: 'file://' + join(here, 'index.html').replace(/\\/g, '/')
});
const { window } = dom;

let failed = false;
try {
  window.eval(engineJs);
  window.eval(appJs);

  // app.js 在 readyState === 'loading' 时延迟到 DOMContentLoaded 初始化。
  if (window.document.readyState === 'loading') {
    await new Promise((resolve) => {
      window.addEventListener('DOMContentLoaded', resolve, { once: true });
    });
  }

  const demo = window.SuperCollabDemo;
  assert.ok(demo, 'window.SuperCollabDemo 未暴露');
  assert.equal(typeof demo.step, 'function');
  assert.equal(typeof demo.stop, 'function');

  // 停掉自动演示定时器，改为手动推进，保证断言稳定。
  demo.stop();
  demo.reset();

  const engine = demo.engine;
  const a = engine.dispatchTask({ title: '页面骨架' });
  const b = engine.dispatchTask({ title: '状态引擎' });
  engine.dispatchTask({ title: '交互集成', dependsOn: [a.title, b.title] });
  engine.sendMessage(a.id, 'super-3', 'DOM 契约：卡片与状态徽标');
  engine.sendMessage(b.id, 'super-3', 'API 契约：step / getState');

  for (let i = 0; i < 12; i++) demo.step(25);

  const doc = window.document;

  // 1) #board 渲染出任务卡片（标题 / 状态徽标 / 分支 / 进度条 / 依赖 / 合并结果 / 日志）
  const cards = doc.querySelectorAll('#board .agent-card');
  assert.ok(cards.length >= 3, `#board 应有至少 3 张卡片，实际 ${cards.length}`);
  assert.ok(doc.querySelector('#board .card-title').textContent.length > 0, '卡片缺少标题');
  assert.ok(doc.querySelector('#board .card-status').textContent.length > 0, '卡片缺少状态徽标');
  assert.ok(doc.querySelector('#board .card-branch').textContent.includes('iflow/super/'), '卡片缺少分支');
  assert.ok(doc.querySelector('#board .card-progress .card-bar'), '卡片缺少进度条');
  assert.ok(doc.querySelector('#board .card-deps'), '依赖任务未展示依赖信息');
  assert.ok(doc.querySelector('#board .card-desc').textContent.includes('合并结果'), '缺少合并结果');
  assert.ok(doc.querySelector('#board .card-logs .card-log-line'), '卡片缺少日志');

  // 2) #relay-log 有中转消息
  const relays = doc.querySelectorAll('#relay-log .log-entry.relay');
  assert.ok(relays.length >= 2, `#relay-log 应有中转消息，实际 ${relays.length}`);
  assert.ok(doc.querySelector('#relay-log').textContent.includes('DOM 契约'), '中转消息文本缺失');

  // 3) #merge-log 有合并记录
  const merges = doc.querySelectorAll('#merge-log .log-entry.merge');
  assert.ok(merges.length >= 3, `#merge-log 应有合并记录，实际 ${merges.length}`);
  assert.ok(doc.querySelector('#merge-log').textContent.includes('auto-merged'), '合并结果文本缺失');

  // 4) #status-summary 渲染统计文本
  const summary = doc.querySelector('#status-summary');
  assert.ok(summary, '#status-summary 不存在');
  assert.ok(summary.textContent.length > 0, '#status-summary 无统计文本');
  assert.equal(summary.querySelector('[data-field="completed"]').textContent, '3', '完成数统计不正确');
  assert.equal(summary.querySelector('[data-field="total"]').textContent, '3', '任务总数统计不正确');

  // 5) 派发表单绑定：提交后新增卡片并清空标题输入
  const stateBefore = doc.querySelectorAll('#board .agent-card').length;
  const titleInput = doc.querySelector('#task-title-input');
  titleInput.value = '手动派发任务';
  const form = doc.querySelector('#dispatch-form');
  const submitEvent = new window.Event('submit', { bubbles: true, cancelable: true });
  form.dispatchEvent(submitEvent);
  assert.equal(submitEvent.defaultPrevented, true, 'submit 未阻止页面刷新');
  assert.equal(doc.querySelectorAll('#board .agent-card').length, stateBefore + 1, '手动派发未新增卡片');
  assert.equal(titleInput.value, '', '派发后标题输入未清空');

  // 6) 重置后清空全部 UI
  demo.reset();
  assert.equal(doc.querySelectorAll('#board .agent-card').length, 0, '重置后看板未清空');
  assert.equal(doc.querySelectorAll('#relay-log .log-entry').length, 0, '重置后中转日志未清空');

  console.log('smoke: PASS - board / relay / merge / stats / form / reset 均通过');
} catch (err) {
  failed = true;
  console.error('smoke: FAIL');
  console.error(err && err.stack ? err.stack : err);
} finally {
  window.close();
}

process.exitCode = failed ? 1 : 0;
