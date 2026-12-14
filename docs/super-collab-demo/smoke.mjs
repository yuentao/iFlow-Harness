/* 静态演示冒烟验证：用 jsdom 加载 index.html，注入 engine.js 与 app.js，
   停止自动播放后循环 stepDemo() 逐条推进完整脚本，断言 8 种协作方式所需
   的状态、日志、阶段更新、统计与交互控件均正确渲染。 */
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
  for (const fn of ['step', 'stepDemo', 'runDemo', 'reset', 'stop', 'pause', 'resume', 'setSpeed', 'render']) {
    assert.equal(typeof demo[fn], 'function', `SuperCollabDemo.${fn} 应为函数`);
  }

  // 停掉自动播放，改为手动逐条推进脚本，保证断言稳定。
  demo.stop();
  demo.reset();
  const doc = window.document;

  // 交互控件存在（暂停 / 单步 / 调速）。
  assert.ok(doc.querySelector('#pause-btn'), '#pause-btn 不存在');
  assert.ok(doc.querySelector('#step-btn'), '#step-btn 不存在');
  assert.ok(doc.querySelector('#speed-select'), '#speed-select 不存在');
  assert.equal(typeof demo.setSpeed, 'function');

  // 调速函数生效（运行与停止状态均不应抛错）。
  demo.setSpeed('fast');
  assert.equal(doc.querySelector('#speed-select').value, 'fast', 'setSpeed 未同步下拉框');
  demo.setSpeed('normal');

  // 暂停 / 继续可调用。
  demo.pause();
  demo.resume();
  demo.pause();

  // 逐条推进脚本，记录出现过的状态与阶段文本。
  const seenStatuses = new Set();
  const seenPhases = new Set();
  let iterations = 0;
  assert.ok(demo.totalSteps >= 50, `脚本步数不足：${demo.totalSteps}`);

  while (!demo.isDemoDone()) {
    const before = demo.stepCount;
    const done = demo.stepDemo();
    iterations += 1;
    assert.ok(iterations < 500, 'stepDemo 循环未终止');

    const phaseText = doc.querySelector('#demo-progress').textContent;
    if (phaseText) seenPhases.add(phaseText);
    const state = demo.engine.getState();
    state.tasks.forEach((t) => seenStatuses.add(t.status));
    assert.ok(demo.stepCount === before + 1, 'stepDemo 每次应恰好推进一条');
    if (done) break;
  }

  assert.ok(demo.isDemoDone(), '演示未执行完成');
  assert.ok(iterations >= 50, `实际推进步数不足：${iterations}`);

  // 阶段文本随阶段更新：至少出现阶段 1/8、阶段 8/8 与完成态。
  const phaseJoined = [...seenPhases].join(' | ');
  assert.ok(phaseJoined.includes('阶段 1/8'), '未出现阶段 1/8');
  assert.ok(phaseJoined.includes('阶段 8/8'), '未出现阶段 8/8');
  assert.ok(seenPhases.size >= 8, `阶段文本种类过少：${seenPhases.size}`);
  assert.ok(doc.querySelector('#demo-phase').textContent.length > 0, '#demo-phase 无文本');

  // 1) #board 渲染出任务卡片，且演示过程中出现多种真实状态。
  const cards = doc.querySelectorAll('#board .agent-card');
  assert.ok(cards.length >= 8, `#board 应有至少 8 张卡片，实际 ${cards.length}`);
  assert.ok(doc.querySelector('#board .card-title').textContent.length > 0, '卡片缺少标题');
  assert.ok(doc.querySelector('#board .card-status').textContent.length > 0, '卡片缺少状态徽标');
  assert.ok(doc.querySelector('#board .card-branch').textContent.includes('iflow/super/'), '卡片缺少分支');
  assert.ok(doc.querySelector('#board .card-progress .card-bar'), '卡片缺少进度条');
  assert.ok(doc.querySelector('#board .card-deps'), '依赖任务未展示依赖信息');
  assert.ok(doc.querySelector('#board .card-desc').textContent.includes('合并结果'), '缺少合并结果');
  assert.ok(doc.querySelector('#board .card-logs .card-log-line'), '卡片缺少日志');
  for (const status of ['queued', 'running', 'awaiting', 'completed', 'failed']) {
    assert.ok(seenStatuses.has(status), `演示过程中未出现状态 ${status}`);
  }

  // 2) #relay-log 有主会话中转消息。
  const relays = doc.querySelectorAll('#relay-log .log-entry.relay');
  assert.ok(relays.length >= 3, `#relay-log 应有至少 3 条中转消息，实际 ${relays.length}`);
  const relayText = doc.querySelector('#relay-log').textContent;
  assert.ok(relayText.includes('DOM 契约'), '缺少 DOM 契约中转');
  assert.ok(relayText.includes('API 契约'), '缺少 API 契约中转');
  assert.ok(relayText.includes('数据契约'), '缺少数据契约中转');

  // 3) #merge-log 包含 auto-merged / conflict / merged-by-child。
  const merges = doc.querySelectorAll('#merge-log .log-entry.merge');
  assert.ok(merges.length >= 3, `#merge-log 应有合并记录，实际 ${merges.length}`);
  const mergeText = doc.querySelector('#merge-log').textContent;
  for (const outcome of ['auto-merged', 'conflict', 'merged-by-child']) {
    assert.ok(mergeText.includes(outcome), `#merge-log 缺少 ${outcome}`);
  }
  assert.ok(doc.querySelector('#merge-log [data-outcome="conflict"]'), '缺少 conflict 标记');
  assert.ok(doc.querySelector('#merge-log [data-outcome="merged-by-child"]'), '缺少 merged-by-child 标记');

  // 4) #status-summary 有统计文本（total 与 completed 等）。
  const summary = doc.querySelector('#status-summary');
  assert.ok(summary, '#status-summary 不存在');
  assert.ok(summary.textContent.length > 0, '#status-summary 无统计文本');
  assert.ok(Number(summary.querySelector('[data-field="total"]').textContent) >= 8, '任务总数统计不正确');
  assert.ok(Number(summary.querySelector('[data-field="completed"]').textContent) >= 1, '完成数统计不正确');

  // 5) 单步按钮：暂停自动播放并推进一条脚本。
  demo.runDemo();
  demo.stop();
  demo.reset();
  const stepBtn = doc.querySelector('#step-btn');
  stepBtn.dispatchEvent(new window.Event('click', { bubbles: true }));
  assert.equal(demo.stepCount, 1, '单步按钮未推进一条脚本');

  // 6) 手动派发在演示重置后仍可用（不会因标题/id 查找错乱破坏任务）。
  demo.reset();
  const titleInput = doc.querySelector('#task-title-input');
  titleInput.value = '手动派发任务';
  const form = doc.querySelector('#dispatch-form');
  const submitEvent = new window.Event('submit', { bubbles: true, cancelable: true });
  form.dispatchEvent(submitEvent);
  assert.equal(submitEvent.defaultPrevented, true, 'submit 未阻止页面刷新');
  assert.equal(doc.querySelectorAll('#board .agent-card').length, 1, '手动派发未新增卡片');
  assert.equal(titleInput.value, '', '派发后标题输入未清空');

  // 7) 重置清空全部 UI。
  demo.reset();
  assert.equal(doc.querySelectorAll('#board .agent-card').length, 0, '重置后看板未清空');
  assert.equal(doc.querySelectorAll('#relay-log .log-entry').length, 0, '重置后中转日志未清空');
  assert.equal(doc.querySelectorAll('#merge-log .log-entry').length, 0, '重置后合并日志未清空');

  console.log('smoke: PASS - 8 阶段脚本 / 状态 / 中转 / 合并 / 统计 / 单步 / 调速 / 派发 / 重置 均通过');
} catch (err) {
  failed = true;
  console.error('smoke: FAIL');
  console.error(err && err.stack ? err.stack : err);
} finally {
  window.close();
}

process.exitCode = failed ? 1 : 0;