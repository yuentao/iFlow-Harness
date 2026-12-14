/* ============================================================
   超流体 · 多子会话协作演示 — 交互集成层
   经典脚本（非 module），浏览器 file:// 可直接运行。
   职责：读取 window.SuperCollabEngine，创建引擎，把状态渲染到
   DOM，绑定表单/按钮，并在加载后自动播放内置演示。
   ============================================================ */
(function (global) {
  'use strict';

  var EngineApi = global.SuperCollabEngine;
  if (!EngineApi || typeof EngineApi.createEngine !== 'function') {
    throw new Error('SuperCollabEngine 未加载：请确认 engine.js 在 app.js 之前引入');
  }

  var engine = EngineApi.createEngine({ maxConcurrent: 2, autoMerge: true });

  var dom = {};
  var demoTimer = null;
  var demoActive = false;

  var STATUS_LABELS = {
    queued: '排队中',
    running: '运行中',
    awaiting: '等待依赖',
    completed: '已完成',
    failed: '失败'
  };
  var STAT_FIELDS = ['queued', 'running', 'awaiting', 'completed', 'failed'];

  function $(id) {
    return global.document.getElementById(id);
  }

  function makeEl(tag, className, text) {
    var node = global.document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = String(text);
    return node;
  }

  function taskById(tasks, id) {
    for (var i = 0; i < tasks.length; i++) if (tasks[i].id === id) return tasks[i];
    return null;
  }

  /* 引擎用 queued 表示「等待调度」；对依赖尚未满足的任务，展示为 awaiting，
     以便直观呈现依赖门控。 */
  function displayStatus(task, tasks) {
    if (task.status !== 'queued') return task.status;
    for (var i = 0; i < task.dependsOn.length; i++) {
      var dep = taskById(tasks, task.dependsOn[i]);
      if (!dep || dep.status !== 'completed') return 'awaiting';
    }
    return 'queued';
  }

  function cacheDom() {
    dom.board = $('board');
    dom.relayLog = $('relay-log');
    dom.mergeLog = $('merge-log');
    dom.statusSummary = $('status-summary');
    dom.dispatchForm = $('dispatch-form');
    dom.titleInput = $('task-title-input');
    dom.depsInput = $('task-deps-input');
    dom.runDemoBtn = $('run-demo-btn');
    dom.resetBtn = $('reset-btn');
  }

  function renderBoard(state) {
    if (!dom.board) return;
    dom.board.textContent = '';
    state.tasks.forEach(function (task) {
      var status = displayStatus(task, state.tasks);
      var card = makeEl('div', 'agent-card ' + status + ' status-' + status);

      var head = makeEl('div', 'card-head');
      head.appendChild(makeEl('h3', 'card-title', task.title));
      head.appendChild(makeEl('span', 'card-status', STATUS_LABELS[status] || status));
      card.appendChild(head);

      card.appendChild(makeEl('span', 'card-branch', task.id + ' · ' + task.branch));

      if (task.dependsOn.length) {
        var depNames = task.dependsOn.map(function (id) {
          var dep = taskById(state.tasks, id);
          return dep ? dep.title : id;
        });
        card.appendChild(makeEl('div', 'card-deps', '依赖：' + depNames.join('、')));
      }

      if (task.mergeOutcome) {
        card.appendChild(makeEl('div', 'card-desc', '合并结果：' + task.mergeOutcome));
      }

      var logs = makeEl('div', 'card-logs');
      task.logs.forEach(function (line) {
        logs.appendChild(makeEl('div', 'card-log-line', line));
      });
      card.appendChild(logs);

      var progress = makeEl('div', 'card-progress');
      var bar = makeEl('div', 'card-bar');
      bar.style.width = Math.max(0, Math.min(100, task.progress || 0)) + '%';
      progress.appendChild(bar);
      card.appendChild(progress);

      dom.board.appendChild(card);
    });
  }

  function renderRelay(state) {
    if (!dom.relayLog) return;
    dom.relayLog.textContent = '';
    state.relayLog.forEach(function (msg) {
      var entry = makeEl('div', 'log-entry relay');
      entry.appendChild(makeEl('span', 'log-time', '#' + msg.at));
      entry.appendChild(makeEl('span', 'log-actor', msg.from + ' → ' + msg.to));
      entry.appendChild(makeEl('span', 'log-message', msg.text));
      dom.relayLog.appendChild(entry);
    });
  }

  function renderMerge(state) {
    if (!dom.mergeLog) return;
    dom.mergeLog.textContent = '';
    state.mergeLog.forEach(function (record) {
      var entry = makeEl('div', 'log-entry merge');
      entry.appendChild(makeEl('span', 'log-time', '#' + record.at));
      entry.appendChild(makeEl('span', 'log-actor', record.branch));
      entry.appendChild(makeEl('span', 'log-message', record.outcome));
      dom.mergeLog.appendChild(entry);
    });
  }

  function renderStats(state) {
    if (!dom.statusSummary) return;
    var values = {};
    STAT_FIELDS.forEach(function (field) { values[field] = state.stats[field] || 0; });

    /* 引擎不单独设置 awaiting 状态，这里用「依赖未满足的排队任务」补足展示。 */
    var awaiting = 0;
    state.tasks.forEach(function (task) {
      if (displayStatus(task, state.tasks) === 'awaiting') awaiting++;
    });
    values.awaiting = awaiting;
    values.total = state.tasks.length;

    Object.keys(values).forEach(function (field) {
      var node = dom.statusSummary.querySelector('[data-field="' + field + '"]');
      if (node) node.textContent = String(values[field]);
    });
  }

  function render(state) {
    var snapshot = state || engine.getState();
    renderBoard(snapshot);
    renderRelay(snapshot);
    renderMerge(snapshot);
    renderStats(snapshot);
  }

  function step(deltaMs) {
    engine.step(deltaMs);
    render();
  }

  function stop() {
    demoActive = false;
    if (demoTimer !== null) {
      global.clearInterval(demoTimer);
      demoTimer = null;
    }
  }

  function reset() {
    stop();
    engine.reset();
    render();
  }

  /* 自动演示：单个定时器逐帧推进，依次派发三个任务并用 sendMessage
     演示主会话在子会话间转达 DOM/API 契约，展示依赖门控与自动合并。 */
  function runDemo() {
    stop();
    engine.reset();
    render();

    var refs = {};
    var frame = 0;
    var totalFrames = 8;

    function demoFrame() {
      switch (frame) {
        case 0:
          refs.a = engine.dispatchTask({ title: '页面骨架' });
          engine.dispatchTask({ title: '状态引擎' });
          refs.c = engine.dispatchTask({
            title: '交互集成',
            dependsOn: [refs.a.title, '状态引擎']
          });
          break;
        case 2:
          engine.sendMessage(refs.a.id, refs.c.id,
            'DOM 契约转达：#board 渲染子会话卡片，状态徽标含 queued/running/awaiting/completed/failed，进度条使用 .card-bar');
          break;
        case 3:
          engine.sendMessage('super-2', refs.c.id,
            'API 契约转达：createEngine/dispatchTask/step/sendMessage/getState，step 推进进度，getState().stats 提供统计');
          break;
      }

      engine.step(25);
      render();
      frame++;
      if (frame >= totalFrames) stop();
    }

    demoActive = true;
    demoTimer = global.setInterval(demoFrame, 120);
  }

  function parseDeps(raw) {
    if (!raw) return [];
    return String(raw)
      .split(/[,，]/)
      .map(function (part) { return part.trim(); })
      .filter(function (part) { return part.length > 0; });
  }

  function bindEvents() {
    if (dom.dispatchForm) {
      dom.dispatchForm.addEventListener('submit', function (event) {
        if (event && typeof event.preventDefault === 'function') event.preventDefault();
        var title = dom.titleInput ? dom.titleInput.value.trim() : '';
        if (!title) return false;
        var deps = parseDeps(dom.depsInput ? dom.depsInput.value : '');
        stop();
        engine.dispatchTask({ title: title, dependsOn: deps });
        if (dom.titleInput) dom.titleInput.value = '';
        render();
        return false;
      });
    }

    if (dom.runDemoBtn) {
      dom.runDemoBtn.addEventListener('click', function () { runDemo(); });
    }
    if (dom.resetBtn) {
      dom.resetBtn.addEventListener('click', function () { reset(); });
    }
  }

  function init() {
    cacheDom();
    bindEvents();
    engine.subscribe(function (state) { render(state); });
    render();
    runDemo();
  }

  /* 测试与调试入口。stop() 用于清除自动演示定时器。 */
  global.SuperCollabDemo = {
    engine: engine,
    render: render,
    step: step,
    runDemo: runDemo,
    reset: reset,
    stop: stop,
    get demoActive() { return demoActive; }
  };

  if (global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : this);
