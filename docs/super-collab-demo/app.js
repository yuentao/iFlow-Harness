/* ============================================================
   超流体 · 多子会话协作演示 — 交互集成层
   经典脚本（非 module），浏览器 file:// 可直接运行。
   职责：读取 window.SuperCollabEngine / window.SuperCollabTopology，
   创建引擎，把状态渲染到 DOM 与 SVG 拓扑图，绑定派发 / 播放 /
   暂停 / 单步 / 调速 / 重置，并用可测试的 stepDemo() 逐条推进一段
   覆盖 8 种协作方式的长演示脚本。
   ============================================================ */
(function (global) {
  'use strict';

  var EngineApi = global.SuperCollabEngine;
  if (!EngineApi || typeof EngineApi.createEngine !== 'function') {
    throw new Error('SuperCollabEngine 未加载：请确认 engine.js 在 app.js 之前引入');
  }

  var engine = EngineApi.createEngine({ maxConcurrent: 2, autoMerge: true });

  var dom = {};
  var timer = null;
  var playing = false;
  var paused = false;

  var SPEEDS = { slow: 400, normal: 240, fast: 120 };
  var speed = 'normal';
  var PROGRESS = 20; // 每个推进步给 running 任务增加的进度（5 步完成一个任务）

  /* ---------------- 拓扑图常量与状态 ---------------- */
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var EDGE_COLORS = {
    depends: '#7c6cff',
    relay: '#35d0ff',
    merge: '#3ee6a0',
    question: '#ffb648'
  };
  var camera = { x: 0, y: 0, scale: 1 };
  var follow = true;
  var lastLayout = null;
  var topoReady = false;

  var PHASES = [
    { n: 1, title: '并行扇出', desc: 'maxConcurrent=2：页面骨架与状态引擎同时 running，数据契约排队等待并发空位。' },
    { n: 2, title: '依赖扇入', desc: '交互集成依赖前三个任务，依赖未满足时保持 queued，满足后自动启动。' },
    { n: 3, title: '主会话中转', desc: '已完成的子会话把 DOM / API / 数据契约经主会话转达给交互集成。' },
    { n: 4, title: '提问等待回答', desc: '交互集成提问后进入 awaiting，不占并发槽；主会话答复后恢复运行。' },
    { n: 5, title: '失败与重试', desc: '数据校准运行后失败，主会话 retryTask 重新派发并复用同一 worktree。' },
    { n: 6, title: '冲突合并', desc: '标题冲突的布局调整完成后合并冲突，主会话 resolveConflict 转为 merged-by-child。' },
    { n: 7, title: '取消任务', desc: '废弃的临时实验被取消，立即释放并发槽，并由接棒任务接管。' },
    { n: 8, title: '依赖链验收', desc: '最终验收依赖交互集成，完成后汇总全部统计与合并结果。' }
  ];

  var STATUS_LABELS = {
    queued: '排队中',
    running: '运行中',
    awaiting: '等待回答',
    completed: '已完成',
    failed: '失败'
  };
  var STAT_FIELDS = ['queued', 'running', 'awaiting', 'completed', 'failed'];
  var MERGE_LABELS = {
    'auto-merged': '自动合并',
    'merged-by-child': '子会话解决冲突后合入',
    conflict: '合并冲突',
    'no-merge-needed': '无需合并'
  };

  var ref = {};            // 语义键 -> 任务 id（避免标题重名导致查找错乱）
  var script = [];         // 演示脚本：数组每一项是一条可单步推进的指令
  var cursor = 0;          // 下一条待执行的脚本下标
  var currentPhase = 0;    // 当前阶段（0 = 准备就绪）
  var phaseTitle = '准备就绪';
  var phaseDesc = '点击「播放演示」开始，或使用控制栏单步 / 调速 / 暂停。';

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

  function cacheDom() {
    dom.board = $('board');
    dom.relayLog = $('relay-log');
    dom.mergeLog = $('merge-log');
    dom.statusSummary = $('status-summary');
    dom.dispatchForm = $('dispatch-form');
    dom.titleInput = $('task-title-input');
    dom.depsInput = $('task-deps-input');
    dom.runDemoBtn = $('run-demo-btn');
    dom.pauseBtn = $('pause-btn');
    dom.stepBtn = $('step-btn');
    dom.speedSelect = $('speed-select');
    dom.resetBtn = $('reset-btn');
    dom.demoPhase = $('demo-phase');
    dom.demoProgress = $('demo-progress');
    dom.topoViewport = $('topology-viewport');
    dom.followBtn = $('follow-btn');
    dom.zoomInBtn = $('zoom-in-btn');
    dom.zoomOutBtn = $('zoom-out-btn');
    dom.fitBtn = $('fit-btn');
  }

  /* ---------------- 渲染 ---------------- */

  function renderBoard(state) {
    if (!dom.board) return;
    dom.board.textContent = '';
    state.tasks.forEach(function (task) {
      var status = task.status; // 真实状态：queued/running/awaiting/completed/failed
      var card = makeEl('div', 'agent-card ' + status + ' status-' + status);

      var head = makeEl('div', 'card-head');
      head.appendChild(makeEl('h3', 'card-title', task.title));
      head.appendChild(makeEl('span', 'card-status status-' + status, STATUS_LABELS[status] || status));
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
        var desc = makeEl('div', 'card-desc', '合并结果：' + task.mergeOutcome +
          (MERGE_LABELS[task.mergeOutcome] ? '（' + MERGE_LABELS[task.mergeOutcome] + '）' : ''));
        desc.setAttribute('data-outcome', task.mergeOutcome);
        desc.setAttribute('data-merge', task.mergeOutcome);
        card.appendChild(desc);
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
      var outcome = record.outcome || '';
      var entry = makeEl('div', 'log-entry merge merge-' + outcome);
      entry.setAttribute('data-outcome', outcome);
      entry.setAttribute('data-merge', outcome);
      entry.appendChild(makeEl('span', 'log-time', '#' + record.at));
      entry.appendChild(makeEl('span', 'log-actor', record.branch));
      entry.appendChild(makeEl('span', 'log-message', outcome + (MERGE_LABELS[outcome] ? ' · ' + MERGE_LABELS[outcome] : '')));
      dom.mergeLog.appendChild(entry);
    });
  }

  function renderStats(state) {
    if (!dom.statusSummary) return;
    STAT_FIELDS.forEach(function (field) {
      var node = dom.statusSummary.querySelector('[data-field="' + field + '"]');
      if (node) node.textContent = String(state.stats[field] || 0);
    });
    var total = dom.statusSummary.querySelector('[data-field="total"]');
    if (total) total.textContent = String(state.tasks.length);
  }

  function isDemoDone() {
    return script.length > 0 && cursor >= script.length;
  }

  function renderPhase() {
    if (!dom.demoPhase) return;
    var done = isDemoDone();
    var label = done
      ? '演示完成 · 8/8'
      : '阶段 ' + currentPhase + '/8' + (currentPhase ? ' · ' + phaseTitle : '');
    var pct = done ? 100 : (script.length ? Math.round((cursor / script.length) * 100) : 0);

    var titleEl = dom.demoPhase.querySelector('[data-field="phase-title"]');
    var descEl = dom.demoPhase.querySelector('[data-field="phase-desc"]');
    var pctEl = dom.demoPhase.querySelector('[data-field="phase-pct"]');
    var barEl = dom.demoPhase.querySelector('[data-field="phase-bar"]');
    if (titleEl) titleEl.textContent = done ? '演示完成' : phaseTitle;
    if (descEl) descEl.textContent = done
      ? '8 种协作方式已全部演示，统计与合并结果见上方面板。'
      : phaseDesc;
    if (pctEl) pctEl.textContent = pct + '%';
    if (barEl) barEl.style.width = pct + '%';
    if (dom.demoProgress) dom.demoProgress.textContent = label;
  }

  function updateControls() {
    var busy = playing || paused || cursor > 0;
    var done = isDemoDone();
    if (dom.pauseBtn) {
      dom.pauseBtn.disabled = !busy || done;
      dom.pauseBtn.textContent = paused ? '▶ 继续' : '⏸ 暂停';
    }
    if (dom.stepBtn) dom.stepBtn.disabled = done;
    if (dom.speedSelect) dom.speedSelect.value = speed;
  }

  /* ---------------- 拓扑图（SVG） ---------------- */

  function topologyApi() {
    return global.SuperCollabTopology;
  }

  function fmtNum(n) {
    if (typeof n !== 'number' || !isFinite(n)) n = 0;
    return Math.round(n * 100) / 100;
  }

  function svgEl(tag, attrs, text) {
    var el = global.document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        if (attrs[key] != null) el.setAttribute(key, String(attrs[key]));
      });
    }
    if (text != null) el.textContent = String(text);
    return el;
  }

  function truncateText(str, max) {
    var s = String(str == null ? '' : str);
    return s.length > max ? s.slice(0, max - 1) + '…' : s;
  }

  function viewportSize() {
    var vp = dom.topoViewport;
    var w = vp && vp.clientWidth ? vp.clientWidth : 960;
    var h = vp && vp.clientHeight ? vp.clientHeight : 520;
    return { width: w, height: h };
  }

  function initTopology() {
    var api = topologyApi();
    if (!dom.topoViewport || !api || typeof api.computeLayout !== 'function') return;
    var vp = viewportSize();
    var svg = svgEl('svg', {
      viewBox: '0 0 ' + vp.width + ' ' + vp.height,
      preserveAspectRatio: 'xMidYMid meet',
      role: 'img',
      'aria-label': '子会话协作拓扑图'
    });

    var defs = svgEl('defs');
    Object.keys(EDGE_COLORS).forEach(function (kind) {
      var marker = svgEl('marker', {
        id: 'topo-arrow-' + kind,
        viewBox: '0 0 10 10',
        refX: 9, refY: 5,
        markerWidth: 6, markerHeight: 6,
        orient: 'auto-start-reverse'
      });
      var head = svgEl('path', { class: 'topo-arrow', d: 'M 0 0 L 10 5 L 0 10 z' });
      head.style.setProperty('--edge-color', EDGE_COLORS[kind]);
      marker.appendChild(head);
      defs.appendChild(marker);
    });
    svg.appendChild(defs);

    var cameraGroup = svgEl('g', { class: 'topo-camera' });
    dom.topoEdgesLayer = svgEl('g', { class: 'topo-edges-layer' });
    dom.topoNodesLayer = svgEl('g', { class: 'topo-nodes-layer' });
    cameraGroup.appendChild(dom.topoEdgesLayer);
    cameraGroup.appendChild(dom.topoNodesLayer);
    svg.appendChild(cameraGroup);

    dom.topoSvg = svg;
    dom.topoCamera = cameraGroup;
    dom.topoViewport.appendChild(svg);
    topoReady = true;

    bindTopologyInteractions();
    setFollow(true);
    applyCamera();
  }

  function applyCamera() {
    if (!dom.topoCamera) return;
    var x = fmtNum(camera.x), y = fmtNum(camera.y), s = fmtNum(camera.scale);
    var transform = 'translate(' + x + 'px, ' + y + 'px) scale(' + s + ')';
    dom.topoCamera.setAttribute('transform', transform);
    dom.topoCamera.style.transform = transform;
  }

  function recomputeCamera(focusIds) {
    var api = topologyApi();
    if (!api || typeof api.computeCamera !== 'function' || !lastLayout) return;
    camera = api.computeCamera(lastLayout, viewportSize(), {
      focusIds: focusIds || lastLayout.activeNodeIds || []
    });
    applyCamera();
  }

  function setFollow(on) {
    follow = !!on;
    if (dom.followBtn) {
      dom.followBtn.textContent = follow ? '跟随视角：开' : '跟随视角：关';
      dom.followBtn.setAttribute('aria-pressed', follow ? 'true' : 'false');
    }
    if (follow && topoReady) recomputeCamera();
  }

  function disableFollow() {
    if (follow) setFollow(false);
  }

  function zoomBy(factor) {
    var vp = viewportSize();
    var cx = vp.width / 2, cy = vp.height / 2;
    var worldX = (cx - camera.x) / (camera.scale || 1);
    var worldY = (cy - camera.y) / (camera.scale || 1);
    var next = Math.max(0.3, Math.min(2.6, camera.scale * factor));
    camera.scale = next;
    camera.x = cx - worldX * next;
    camera.y = cy - worldY * next;
    disableFollow();
    applyCamera();
  }

  function fitAll() {
    var api = topologyApi();
    if (!api || typeof api.computeCamera !== 'function' || !lastLayout) return;
    camera = api.computeCamera(lastLayout, viewportSize(), {
      focusIds: lastLayout.nodes.map(function (n) { return n.id; }),
      padding: 40
    });
    disableFollow();
    applyCamera();
  }

  function focusOn(id) {
    var api = topologyApi();
    if (!api || typeof api.computeCamera !== 'function' || !lastLayout) return;
    var exists = lastLayout.nodes.some(function (n) { return n.id === id; });
    if (!exists) return;
    camera = api.computeCamera(lastLayout, viewportSize(), { focusIds: [id] });
    applyCamera();
  }

  function renderTopology(state) {
    if (!topoReady) return;
    var api = topologyApi();
    if (!api || typeof api.computeLayout !== 'function') return;
    var layout = api.computeLayout(state);
    lastLayout = layout;

    var vp = viewportSize();
    dom.topoSvg.setAttribute('viewBox', '0 0 ' + vp.width + ' ' + vp.height);

    var nodeMap = {};
    layout.nodes.forEach(function (n) { nodeMap[n.id] = n; });
    var activeEdges = {};
    (layout.activeEdgeIds || []).forEach(function (id) { activeEdges[id] = true; });

    // ---- 边：箭头 / 类型配色 / 激活态 / 流向动画 ----
    var edgesLayer = dom.topoEdgesLayer;
    edgesLayer.textContent = '';
    layout.edges.forEach(function (edge, index) {
      var isActive = !!activeEdges[edge.id];
      var cls = 'topo-edge topo-edge--' + edge.kind + (isActive ? ' is-active' : '');
      edgesLayer.appendChild(svgEl('path', {
        id: 'topo-edge-path-' + index,
        class: cls,
        d: edge.path,
        'data-edge-id': edge.id,
        'marker-end': 'url(#topo-arrow-' + edge.kind + ')'
      }));

      // relay / question 必用 animateMotion 展示消息流向；激活的依赖/合并边
      // 同时用流动虚线（CSS .is-active）与沿 path 的小圆点强化方向感。
      var moving = edge.kind === 'relay' || edge.kind === 'question' || isActive;
      if (moving) {
        var particle = svgEl('circle', {
          class: 'topo-particle',
          r: (edge.kind === 'relay' || edge.kind === 'question') ? 4 : 3
        });
        particle.style.setProperty('--edge-color', EDGE_COLORS[edge.kind] || '#35d0ff');
        var motion = svgEl('animateMotion', {
          dur: (edge.kind === 'relay' || edge.kind === 'question') ? '2.6s' : '2s',
          repeatCount: 'indefinite',
          path: edge.path
        });
        particle.appendChild(motion);
        edgesLayer.appendChild(particle);
      }

      if (edge.kind === 'relay' && isActive && nodeMap.orchestrator) {
        var orch = nodeMap.orchestrator;
        edgesLayer.appendChild(svgEl('text', {
          class: 'topo-label',
          x: fmtNum(orch.x + orch.w / 2 + 8),
          y: fmtNum(orch.y + orch.h + 16)
        }, '经主会话中转'));
      } else if (edge.label && nodeMap[edge.from]) {
        var src = nodeMap[edge.from];
        edgesLayer.appendChild(svgEl('text', {
          class: 'topo-label',
          x: fmtNum(src.x + src.w / 2 + 6),
          y: fmtNum(src.y - 6)
        }, edge.label));
      }
    });

    // ---- 节点：主会话 / 主分支 / 任务（状态 / 标题 / 元信息 / 进度 / 合并结果）----
    var nodesLayer = dom.topoNodesLayer;
    nodesLayer.textContent = '';
    layout.nodes.forEach(function (node) {
      var classes = ['topo-node', 'topo-node--' + node.kind];
      if (node.kind === 'task' && node.status) classes.push('topo-node--status-' + node.status);
      var g = svgEl('g', {
        class: classes.join(' '),
        transform: 'translate(' + fmtNum(node.x) + ', ' + fmtNum(node.y) + ')',
        'data-node-id': node.id
      });
      g.appendChild(svgEl('rect', {
        class: 'topo-node-box', x: 0, y: 0,
        width: node.w, height: node.h, rx: 10, ry: 10
      }));
      g.appendChild(svgEl('text', { class: 'topo-node-title', x: 12, y: 22 },
        truncateText(node.title, 12)));

      var meta;
      if (node.kind === 'orchestrator') meta = '主会话 · 中转枢纽';
      else if (node.kind === 'branch') meta = '主分支 · 自动合并';
      else meta = (STATUS_LABELS[node.status] || node.status || '') + ' · ' + node.taskId;
      g.appendChild(svgEl('text', { class: 'topo-node-meta', x: 12, y: 40 }, meta));

      if (node.kind === 'task') {
        var pct = Math.max(0, Math.min(100, Number(node.progress) || 0));
        var barW = Math.max(0, node.w - 24);
        g.appendChild(svgEl('rect', {
          class: 'topo-progress-track', x: 12, y: node.h - 14,
          width: barW, height: 5, rx: 2.5
        }));
        g.appendChild(svgEl('rect', {
          class: 'topo-progress-fill', x: 12, y: node.h - 14,
          width: fmtNum(barW * pct / 100), height: 5, rx: 2.5
        }));
        if (node.mergeOutcome) {
          g.appendChild(svgEl('text', { class: 'topo-node-meta', x: 12, y: node.h - 22 },
            '合并：' + node.mergeOutcome));
        }
      }
      nodesLayer.appendChild(g);
    });

    if (follow) recomputeCamera();
  }

  function bindTopologyInteractions() {
    var svg = dom.topoSvg;
    if (!svg || typeof svg.addEventListener !== 'function') return;
    var dragging = false;
    var sx = 0, sy = 0, camX = 0, camY = 0;

    svg.addEventListener('mousedown', function (e) {
      dragging = true;
      sx = (e && e.clientX) || 0;
      sy = (e && e.clientY) || 0;
      camX = camera.x; camY = camera.y;
      if (dom.topoViewport) dom.topoViewport.classList.add('is-dragging');
      svg.classList.add('is-dragging');
    });
    global.addEventListener('mousemove', function (e) {
      if (!dragging) return;
      camera.x = camX + (((e && e.clientX) || 0) - sx);
      camera.y = camY + (((e && e.clientY) || 0) - sy);
      disableFollow();
      applyCamera();
    });
    global.addEventListener('mouseup', function () {
      if (!dragging) return;
      dragging = false;
      if (dom.topoViewport) dom.topoViewport.classList.remove('is-dragging');
      svg.classList.remove('is-dragging');
    });
    svg.addEventListener('wheel', function (e) {
      var dy = (e && typeof e.deltaY === 'number') ? e.deltaY : 0;
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      zoomBy(dy < 0 ? 1.12 : 0.89);
    }, { passive: false });

    if (dom.followBtn) dom.followBtn.addEventListener('click', function () { setFollow(!follow); });
    if (dom.zoomInBtn) dom.zoomInBtn.addEventListener('click', function () { zoomBy(1.2); });
    if (dom.zoomOutBtn) dom.zoomOutBtn.addEventListener('click', function () { zoomBy(1 / 1.2); });
    if (dom.fitBtn) dom.fitBtn.addEventListener('click', function () { fitAll(); });
  }

  function render(state) {
    var snapshot = state || engine.getState();
    renderBoard(snapshot);
    renderRelay(snapshot);
    renderMerge(snapshot);
    renderStats(snapshot);
    renderPhase();
    renderTopology(snapshot);
    updateControls();
  }

  /* ---------------- 演示脚本 ---------------- */

  function dispatch(title, deps, key) {
    var task = engine.dispatchTask({ title: title, dependsOn: deps || [] });
    if (key) ref[key] = task.id;
    return task.id;
  }

  function buildScript() {
    var steps = [];
    function push(fn) { steps.push(fn); }
    function phase(n) {
      push(function () {
        currentPhase = n;
        phaseTitle = PHASES[n - 1].title;
        phaseDesc = PHASES[n - 1].desc;
      });
    }
    function act(fn) { push(fn); }
    function tick(times) {
      for (var i = 0; i < times; i++) {
        push(function () { engine.step(PROGRESS); });
      }
    }

    // 1) 并行扇出：两个任务 running，第三个因并发上限保持 queued
    phase(1);
    act(function () {
      dispatch('页面骨架', [], 'a');
      dispatch('状态引擎', [], 'b');
      dispatch('数据契约', [], 'c');
    });
    tick(4);

    // 2) 依赖扇入：交互集成依赖前三项，依赖未满足保持 queued，满足后自动启动
    phase(2);
    act(function () {
      dispatch('交互集成', [ref.a, ref.b, ref.c], 'integration');
    });
    tick(1); // 页面骨架 / 状态引擎完成，数据契约启动，交互集成仍 queued
    tick(5); // 数据契约完成，交互集成自动启动

    // 3) 主会话中转：多条 DOM / API / 数据契约消息写入 relay-log
    phase(3);
    act(function () {
      engine.sendMessage(ref.a, ref.integration,
        'DOM 契约转达：#board 渲染子会话卡片，状态徽标 queued/running/awaiting/completed/failed，进度条 .card-bar');
    });
    act(function () {
      engine.sendMessage(ref.b, ref.integration,
        'API 契约转达：createEngine / dispatchTask / step / sendMessage / answerQuestion / getState');
    });
    act(function () {
      engine.sendMessage(ref.c, ref.integration,
        '数据契约转达：任务字段 id / title / status / progress / dependsOn / mergeOutcome');
    });
    tick(3);

    // 4) 提问等待回答：awaiting 不占并发槽，答复后恢复
    phase(4);
    act(function () {
      engine.askQuestion(ref.integration, '请确认按钮文案：开始演示 还是 重播？');
    });
    act(function () { dispatch('文档校对', [], 'proof'); }); // 并发槽已释放，立即启动
    tick(5);
    act(function () {
      engine.answerQuestion(ref.integration, '统一使用「开始演示」');
    });
    tick(1);

    // 5) 失败与重试：先失败释放槽，再重试复用 worktree
    phase(5);
    act(function () { dispatch('数据校准', [], 'calib'); });
    tick(3);
    act(function () { engine.failTask(ref.calib, '接口字段变更，校验失败'); });
    act(function () { engine.retryTask(ref.calib); });
    tick(5);

    // 6) 冲突合并：conflict -> merged-by-child
    phase(6);
    act(function () { dispatch('标题冲突的布局调整', [], 'conflict'); });
    tick(5);
    act(function () { engine.resolveConflict(ref.conflict); });

    // 7) 取消任务：failed + 释放并发槽，接棒任务接管
    phase(7);
    act(function () { dispatch('废弃的临时实验', [], 'scrap'); });
    act(function () { engine.cancelTask(ref.scrap); });
    act(function () { dispatch('接棒任务', [], 'relay'); });
    tick(5);

    // 8) 依赖链验收：最终验收 dependsOn 交互集成
    phase(8);
    act(function () { dispatch('最终验收', [ref.integration], 'final'); });
    tick(5);
    act(function () {
      phaseTitle = '演示完成';
      phaseDesc = '8 种协作方式已全部演示，统计与合并结果见上方面板。';
    });

    return steps;
  }

  /* ---------------- 播放控制 ---------------- */

  function clearTimer() {
    if (timer !== null) {
      global.clearInterval(timer);
      timer = null;
    }
    playing = false;
  }

  function delayMs() {
    return SPEEDS[speed] || SPEEDS.normal;
  }

  function startTimer() {
    clearTimer();
    playing = true;
    paused = false;
    timer = global.setInterval(function () {
      stepDemo();
    }, delayMs());
    updateControls();
  }

  function stop() {
    clearTimer();
    paused = false;
    updateControls();
  }

  function reset() {
    stop();
    engine.reset();
    ref = {};
    cursor = 0;
    currentPhase = 0;
    phaseTitle = '准备就绪';
    phaseDesc = '点击「播放演示」开始，或使用控制栏单步 / 调速 / 暂停。';
    render();
  }

  // 逐条推进脚本：返回当前是否已全部执行完（便于测试循环调用）
  function stepDemo() {
    if (isDemoDone()) {
      updateControls();
      return true;
    }
    var fn = script[cursor++];
    if (typeof fn === 'function') fn();
    render();
    if (isDemoDone()) clearTimer();
    updateControls();
    return isDemoDone();
  }

  function runDemo() {
    reset();
    startTimer();
  }

  function pause() {
    if (playing) {
      clearTimer();
      paused = true;
      updateControls();
    }
  }

  function resume() {
    if (paused && !isDemoDone()) startTimer();
  }

  function setSpeed(value) {
    if (Object.prototype.hasOwnProperty.call(SPEEDS, value)) {
      speed = value;
      if (dom.speedSelect) dom.speedSelect.value = speed;
      if (playing) startTimer(); // 运行中切换立即生效
    }
  }

  function step() {
    engine.step();
    render();
  }

  /* ---------------- 事件绑定 ---------------- */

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
        engine.dispatchTask({ title: title, dependsOn: deps });
        if (dom.titleInput) dom.titleInput.value = '';
        if (dom.depsInput) dom.depsInput.value = '';
        render();
        return false;
      });
    }

    if (dom.runDemoBtn) dom.runDemoBtn.addEventListener('click', function () { runDemo(); });
    if (dom.resetBtn) dom.resetBtn.addEventListener('click', function () { reset(); });
    if (dom.pauseBtn) {
      dom.pauseBtn.addEventListener('click', function () {
        if (paused) resume(); else pause();
      });
    }
    if (dom.stepBtn) {
      dom.stepBtn.addEventListener('click', function () {
        pause();
        stepDemo();
      });
    }
    if (dom.speedSelect) {
      dom.speedSelect.addEventListener('change', function () {
        setSpeed(dom.speedSelect.value);
      });
    }
  }

  function init() {
    script = buildScript();
    cacheDom();
    bindEvents();
    initTopology();
    engine.subscribe(function (state) { render(state); });
    render();
    runDemo();
  }

  /* 测试与调试入口。stop() 停自动播放，stepDemo() 逐条推进脚本。 */
  global.SuperCollabDemo = {
    engine: engine,
    render: render,
    step: step,
    runDemo: runDemo,
    reset: reset,
    stop: stop,
    pause: pause,
    resume: resume,
    setSpeed: setSpeed,
    stepDemo: stepDemo,
    isDemoDone: isDemoDone,
    getCamera: function () { return { x: camera.x, y: camera.y, scale: camera.scale }; },
    setFollow: setFollow,
    focusOn: focusOn,
    get follow() { return follow; },
    get demoActive() { return playing; },
    get stepCount() { return cursor; },
    get totalSteps() { return script.length; }
  };

  if (global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : this);
