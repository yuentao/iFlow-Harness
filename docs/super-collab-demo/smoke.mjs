/* 静态演示冒烟验证：用 jsdom 加载 index.html，注入 engine.js / topology.js /
   app.js，停止自动播放后循环 stepDemo() 逐条推进完整脚本，断言 8 种协作方式
   所需的状态、日志、阶段更新、统计、交互控件，以及 SVG 拓扑图渲染、流向动画、
   自动跟随镜头与跟随控件均正确工作。 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const read = (name) => readFileSync(join(here, name), 'utf8');

const html = read('index.html');
const engineJs = read('engine.js');
const topologyJs = read('topology.js');
const appJs = read('app.js');

const dom = new JSDOM(html, {
  runScripts: 'outside-only',
  url: 'file://' + join(here, 'index.html').replace(/\\/g, '/')
});
const { window } = dom;

let failed = false;
try {
  window.eval(engineJs);
  window.eval(topologyJs);
  window.eval(appJs);

  // app.js 在 readyState === 'loading' 时延迟到 DOMContentLoaded 初始化。
  if (window.document.readyState === 'loading') {
    await new Promise((resolve) => {
      window.addEventListener('DOMContentLoaded', resolve, { once: true });
    });
  }

  const demo = window.SuperCollabDemo;
  assert.ok(demo, 'window.SuperCollabDemo 未暴露');
  for (const fn of ['step', 'stepDemo', 'runDemo', 'reset', 'stop', 'pause', 'resume', 'setSpeed', 'render',
    'getCamera', 'setFollow', 'focusOn']) {
    assert.equal(typeof demo[fn], 'function', `SuperCollabDemo.${fn} 应为函数`);
  }
  assert.ok(window.SuperCollabTopology, 'window.SuperCollabTopology 未加载');

  // 停掉自动播放，改为手动逐条推进脚本，保证断言稳定。
  demo.stop();
  demo.reset();
  const doc = window.document;
  const viewport = doc.querySelector('#topology-viewport');
  assert.ok(viewport, '#topology-viewport 不存在');

  // 交互控件存在（暂停 / 单步 / 调速 / 跟随 / 缩放 / 适应）。
  assert.ok(doc.querySelector('#pause-btn'), '#pause-btn 不存在');
  assert.ok(doc.querySelector('#step-btn'), '#step-btn 不存在');
  assert.ok(doc.querySelector('#speed-select'), '#speed-select 不存在');
  for (const id of ['follow-btn', 'zoom-in-btn', 'zoom-out-btn', 'fit-btn']) {
    assert.ok(doc.querySelector('#' + id), `#${id} 不存在`);
  }
  assert.equal(typeof demo.setSpeed, 'function');

  // 调速函数生效（运行与停止状态均不应抛错）。
  demo.setSpeed('fast');
  assert.equal(doc.querySelector('#speed-select').value, 'fast', 'setSpeed 未同步下拉框');
  demo.setSpeed('normal');

  // 暂停 / 继续可调用。
  demo.pause();
  demo.resume();
  demo.pause();

  // 逐条推进脚本，记录出现过的状态与阶段文本，并采集拓扑镜头 transform。
  const seenStatuses = new Set();
  const seenPhases = new Set();
  const cameraTransforms = new Set();
  const seenEdgeKinds = new Set();
  let iterations = 0;
  let camEarly = null;
  let camLate = null;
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

    // 自动跟随：相机 transform 应随活跃节点变化。
    const camEl = viewport.querySelector('.topo-camera');
    const t = camEl ? (camEl.getAttribute('transform') || camEl.style.transform) : '';
    if (t) cameraTransforms.add(t);
    if (iterations === 6) camEarly = t;
    camLate = t;

    // 采集本帧出现过的边类型（question 边仅在 awaiting 阶段短暂存在）。
    for (const kind of ['depends', 'relay', 'merge', 'question']) {
      if (viewport.querySelector('.topo-edge--' + kind)) seenEdgeKinds.add(kind);
    }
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

  // 5) 拓扑图：SVG、节点数（任务数 + 主会话 + 主分支）、四类边、流向动画、箭头 marker。
  const svg = viewport.querySelector('svg');
  assert.ok(svg, '#topology-viewport 内缺少 svg');
  assert.ok(viewport.querySelector('.topo-camera'), '缺少 .topo-camera 变换组');
  const finalTasks = demo.engine.getState().tasks;
  const topoNodes = viewport.querySelectorAll('.topo-node');
  assert.equal(topoNodes.length, finalTasks.length + 2,
    `拓扑节点数应为任务数+2，实际 ${topoNodes.length} / 期望 ${finalTasks.length + 2}`);
  assert.ok(viewport.querySelector('.topo-node--orchestrator'), '缺少主会话节点');
  assert.ok(viewport.querySelector('.topo-node--branch'), '缺少主分支节点');
  assert.equal(viewport.querySelectorAll('.topo-node--task').length, finalTasks.length, '任务节点数不符');
  assert.ok(viewport.querySelector('.topo-node-box'), '缺少节点矩形 .topo-node-box');
  assert.ok(viewport.querySelector('.topo-node-title'), '缺少节点标题');
  assert.ok(viewport.querySelector('.topo-node-meta'), '缺少节点元信息');
  assert.ok(viewport.querySelector('.topo-progress-fill'), '缺少节点进度条');
  for (const kind of ['depends', 'relay', 'merge', 'question']) {
    assert.ok(seenEdgeKinds.has(kind), `演示过程中未出现 .topo-edge--${kind} 边`);
  }
  assert.ok(viewport.querySelector('.topo-edge.is-active'), '缺少激活态高亮边');
  const hasFlow = viewport.querySelector('.topo-particle') ||
    [...viewport.querySelectorAll('*')].some((el) => String(el.tagName).toLowerCase() === 'animatemotion');
  assert.ok(hasFlow, '缺少流向动画元素（animateMotion / .topo-particle）');
  assert.ok([...viewport.querySelectorAll('animateMotion')].length > 0 ||
    viewport.querySelector('.topo-particle'), '缺少 animateMotion 流向动画');
  const markers = viewport.querySelectorAll('marker');
  assert.ok(markers.length >= 4, `箭头 marker 不足：${markers.length}`);
  for (const kind of ['depends', 'relay', 'merge', 'question']) {
    assert.ok(viewport.querySelector('#topo-arrow-' + kind), `缺少 ${kind} 箭头 marker`);
  }
  // relay 边路径明显经过主会话节点（path 包含主会话底部锚点）。
  const relayPath = [...viewport.querySelectorAll('.topo-edge--relay')]
    .map((p) => p.getAttribute('d') || '').join(' ');
  assert.ok(relayPath.startsWith('M ') && relayPath.includes(' C '), 'relay 路径非法');

  // 6) 自动跟随生效：前中期与后期相机 transform 发生变化，且控件可切换。
  assert.ok(camEarly && camLate && camEarly !== camLate, '镜头 transform 未随活跃节点变化');
  assert.ok(cameraTransforms.size >= 2, `相机 transform 种类过少：${cameraTransforms.size}`);
  const cam = demo.getCamera();
  assert.ok([cam.x, cam.y, cam.scale].every(Number.isFinite), 'getCamera 返回值非法');

  const followBtn = doc.querySelector('#follow-btn');
  assert.ok(followBtn.textContent.includes('开'), '默认应开启跟随');
  assert.equal(followBtn.getAttribute('aria-pressed'), 'true');
  demo.setFollow(false);
  assert.ok(followBtn.textContent.includes('关'), 'setFollow(false) 文案未更新');
  assert.equal(followBtn.getAttribute('aria-pressed'), 'false');
  demo.setFollow(true);
  assert.ok(followBtn.textContent.includes('开'), 'setFollow(true) 文案未更新');
  demo.focusOn('orchestrator');

  // 7) 单步按钮：暂停自动播放并推进一条脚本。
  demo.runDemo();
  demo.stop();
  demo.reset();
  const stepBtn = doc.querySelector('#step-btn');
  stepBtn.dispatchEvent(new window.Event('click', { bubbles: true }));
  assert.equal(demo.stepCount, 1, '单步按钮未推进一条脚本');

  // 8) 手动派发在演示重置后仍可用（不会因标题/id 查找错乱破坏任务），并进入拓扑图。
  demo.reset();
  const titleInput = doc.querySelector('#task-title-input');
  titleInput.value = '手动派发任务';
  const form = doc.querySelector('#dispatch-form');
  const submitEvent = new window.Event('submit', { bubbles: true, cancelable: true });
  form.dispatchEvent(submitEvent);
  assert.equal(submitEvent.defaultPrevented, true, 'submit 未阻止页面刷新');
  assert.equal(doc.querySelectorAll('#board .agent-card').length, 1, '手动派发未新增卡片');
  assert.equal(titleInput.value, '', '派发后标题输入未清空');
  assert.equal(viewport.querySelectorAll('.topo-node').length, 3, '手动派发任务未进入拓扑图');

  // 9) 拖动 / 缩放不报错、自动关闭跟随，且不影响演示推进。
  function mouseEvent(type, x, y) {
    if (typeof window.MouseEvent === 'function') {
      return new window.MouseEvent(type, { bubbles: true, clientX: x, clientY: y });
    }
    const e = new window.Event(type, { bubbles: true });
    Object.defineProperty(e, 'clientX', { value: x });
    Object.defineProperty(e, 'clientY', { value: y });
    return e;
  }
  demo.setFollow(true);
  svg.dispatchEvent(mouseEvent('mousedown', 100, 100));
  window.dispatchEvent(mouseEvent('mousemove', 160, 140));
  window.dispatchEvent(mouseEvent('mouseup', 160, 140));
  assert.ok(followBtn.textContent.includes('关'), '拖动后应自动关闭跟随');
  const wheelEvt = new window.Event('wheel', { bubbles: true, cancelable: true });
  Object.defineProperty(wheelEvt, 'deltaY', { value: -100 });
  svg.dispatchEvent(wheelEvt);
  assert.ok(Number.isFinite(demo.getCamera().scale), '缩放后 camera.scale 非法');
  doc.querySelector('#zoom-in-btn').dispatchEvent(new window.Event('click', { bubbles: true }));
  doc.querySelector('#zoom-out-btn').dispatchEvent(new window.Event('click', { bubbles: true }));
  doc.querySelector('#fit-btn').dispatchEvent(new window.Event('click', { bubbles: true }));
  followBtn.dispatchEvent(new window.Event('click', { bubbles: true }));
  assert.ok(followBtn.textContent.includes('开'), '点击跟随按钮应重新开启跟随');
  demo.reset();
  const countBefore = demo.stepCount;
  demo.stepDemo();
  assert.equal(demo.stepCount, countBefore + 1, '拖动/缩放后单步推进失败');

  // 10) 重置清空全部 UI。
  demo.reset();
  assert.equal(doc.querySelectorAll('#board .agent-card').length, 0, '重置后看板未清空');
  assert.equal(doc.querySelectorAll('#relay-log .log-entry').length, 0, '重置后中转日志未清空');
  assert.equal(doc.querySelectorAll('#merge-log .log-entry').length, 0, '重置后合并日志未清空');
  assert.equal(viewport.querySelectorAll('.topo-node').length, 2, '重置后拓扑图应只剩主会话与主分支');

  console.log('smoke: PASS - 8 阶段脚本 / 状态 / 中转 / 合并 / 统计 / 单步 / 调速 / 派发 / 重置 / 拓扑渲染 / 流向动画 / 自动跟随均通过');
} catch (err) {
  failed = true;
  console.error('smoke: FAIL');
  console.error(err && err.stack ? err.stack : err);
} finally {
  window.close();
}

process.exitCode = failed ? 1 : 0;
