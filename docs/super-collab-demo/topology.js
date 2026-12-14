(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module && module.exports) {
    module.exports = api;
  } else {
    root.SuperCollabTopology = api;
  }
  if (typeof globalThis !== 'undefined' && typeof globalThis.SuperCollabTopology === 'undefined') {
    globalThis.SuperCollabTopology = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  // ---- deterministic layout constants ----
  var TASK_W = 220, TASK_H = 96;
  var ORCH_W = 240, ORCH_H = 84;
  var BRANCH_W = 220, BRANCH_H = 84;
  var GAP_X = 60;            // horizontal gap between sibling tasks (>= 60)
  var LAYER_Y0 = 160;        // top y of layer 0
  var LAYER_H = 150;         // vertical pitch (task 96 + gap 54)
  var ORCH_Y = 20;           // orchestrator pinned at top

  var ACTIVE_STATUSES = { running: true, awaiting: true, failed: true };

  function fmt(n) {
    if (typeof n !== 'number' || !isFinite(n)) n = 0;
    return String(Math.round(n * 1000) / 1000);
  }

  function asArray(v) { return Array.isArray(v) ? v : []; }

  function topCenter(n) { return { x: n.x + n.w / 2, y: n.y }; }
  function bottomCenter(n) { return { x: n.x + n.w / 2, y: n.y + n.h }; }
  function leftCenter(n) { return { x: n.x, y: n.y + n.h / 2 }; }
  function rightCenter(n) { return { x: n.x + n.w, y: n.y + n.h / 2 }; }

  // A single downward cubic bezier (source above -> target below).
  function verticalBezier(from, to) {
    var midY = (from.y + to.y) / 2;
    return 'M ' + fmt(from.x) + ' ' + fmt(from.y) +
      ' C ' + fmt(from.x) + ' ' + fmt(midY) +
      ', ' + fmt(to.x) + ' ' + fmt(midY) +
      ', ' + fmt(to.x) + ' ' + fmt(to.y);
  }

  // A left-to-right cubic bezier (source left -> target right).
  function horizontalBezier(from, to) {
    var midX = (from.x + to.x) / 2;
    return 'M ' + fmt(from.x) + ' ' + fmt(from.y) +
      ' C ' + fmt(midX) + ' ' + fmt(from.y) +
      ', ' + fmt(midX) + ' ' + fmt(to.y) +
      ', ' + fmt(to.x) + ' ' + fmt(to.y);
  }

  // Two chained cubic segments: source top -> orchestrator bottom -> target top.
  function relayBezier(src, orch, dst) {
    var s = topCenter(src);
    var o = bottomCenter(orch);
    var d = topCenter(dst);
    var arc1 = Math.max(24, Math.abs(s.y - o.y) / 2);
    var arc2 = Math.max(24, Math.abs(d.y - o.y) / 2);
    return 'M ' + fmt(s.x) + ' ' + fmt(s.y) +
      ' C ' + fmt(s.x) + ' ' + fmt(s.y - arc1) +
      ', ' + fmt(o.x) + ' ' + fmt(o.y + arc1) +
      ', ' + fmt(o.x) + ' ' + fmt(o.y) +
      ' C ' + fmt(o.x) + ' ' + fmt(o.y + arc2) +
      ', ' + fmt(d.x) + ' ' + fmt(d.y - arc2) +
      ', ' + fmt(d.x) + ' ' + fmt(d.y);
  }

  /**
   * Compute a deterministic, non-overlapping topology layout from an
   * engine.getState() snapshot. Never mutates the input.
   */
  function computeLayout(state) {
    var s = state || {};
    var tasks = asArray(s.tasks);
    var relayLog = asArray(s.relayLog);

    var byId = {};
    tasks.forEach(function (t) { if (t && t.id != null) byId[t.id] = t; });

    // Layer = max(dependency layers) + 1, no (known) dependency => 0.
    // Unknown dependencies are ignored; a visiting guard breaks cycles.
    var layerMemo = {};
    var visiting = {};
    function layerOf(id) {
      if (layerMemo[id] !== undefined) return layerMemo[id];
      if (visiting[id]) return 0;
      var task = byId[id];
      if (!task) return 0;
      visiting[id] = true;
      var maxDep = -1;
      asArray(task.dependsOn).forEach(function (dep) {
        if (!byId[dep]) return;
        var l = layerOf(dep);
        if (l > maxDep) maxDep = l;
      });
      visiting[id] = false;
      var layer = maxDep + 1;
      layerMemo[id] = layer;
      return layer;
    }
    tasks.forEach(function (t) { if (t && t.id != null) layerOf(t.id); });

    var groups = {};
    var maxLayer = 0;
    tasks.forEach(function (t) {
      if (!t || t.id == null) return;
      var l = layerMemo[t.id] || 0;
      if (!groups[l]) groups[l] = [];
      groups[l].push(t);
      if (l > maxLayer) maxLayer = l;
    });

    var maxWidth = 0;
    Object.keys(groups).forEach(function (key) {
      var n = groups[key].length;
      var w = n * TASK_W + (n - 1) * GAP_X;
      if (w > maxWidth) maxWidth = w;
    });

    var nodes = [];
    var orchestrator = {
      id: 'orchestrator', kind: 'orchestrator', title: '主会话',
      x: (maxWidth - ORCH_W) / 2, y: ORCH_Y, w: ORCH_W, h: ORCH_H
    };
    nodes.push(orchestrator);

    var nodeById = { orchestrator: orchestrator };
    Object.keys(groups).forEach(function (key) {
      var layer = Number(key);
      var row = groups[key];
      var rowWidth = row.length * TASK_W + (row.length - 1) * GAP_X;
      var startX = (maxWidth - rowWidth) / 2;
      row.forEach(function (t, i) {
        var node = {
          id: 'task:' + t.id, kind: 'task', taskId: t.id,
          title: t.title, status: t.status, progress: t.progress,
          branch: t.branch, mergeOutcome: t.mergeOutcome,
          x: startX + i * (TASK_W + GAP_X),
          y: LAYER_Y0 + layer * LAYER_H,
          w: TASK_W, h: TASK_H, layer: layer
        };
        nodes.push(node);
        nodeById[node.id] = node;
      });
    });

    var taskTop = LAYER_Y0;
    var taskBottom = tasks.length ? (LAYER_Y0 + maxLayer * LAYER_H + TASK_H) : (ORCH_Y + ORCH_H);
    var branchNode = {
      id: 'branch', kind: 'branch', title: '主分支 / 合并',
      x: maxWidth + GAP_X,
      y: (taskTop + taskBottom) / 2 - BRANCH_H / 2,
      w: BRANCH_W, h: BRANCH_H
    };
    nodes.push(branchNode);
    nodeById.branch = branchNode;

    var edges = [];
    function addEdge(e) { edges.push(e); }

    // depends: prerequisite -> successor.
    tasks.forEach(function (t) {
      if (!t || t.id == null) return;
      asArray(t.dependsOn).forEach(function (dep) {
        if (!byId[dep]) return;
        var fromNode = nodeById['task:' + dep];
        var toNode = nodeById['task:' + t.id];
        if (!fromNode || !toNode) return;
        addEdge({
          id: 'depends:' + dep + '->' + t.id,
          kind: 'depends',
          from: 'task:' + dep,
          to: 'task:' + t.id,
          path: verticalBezier(bottomCenter(fromNode), topCenter(toNode))
        });
      });
    });

    // relay: source -> orchestrator -> target, message carried through.
    relayLog.forEach(function (msg, i) {
      if (!msg) return;
      var src = nodeById['task:' + msg.from] || orchestrator;
      var dst = nodeById['task:' + msg.to] || orchestrator;
      addEdge({
        id: 'relay:' + i,
        kind: 'relay',
        from: 'task:' + msg.from,
        to: 'task:' + msg.to,
        via: 'orchestrator',
        path: relayBezier(src, orchestrator, dst),
        message: msg.text
      });
    });

    // merge: task -> branch, one per task with a non-null outcome.
    var merged = {};
    tasks.forEach(function (t) {
      if (!t || t.id == null || t.mergeOutcome == null || merged[t.id]) return;
      merged[t.id] = true;
      var fromNode = nodeById['task:' + t.id];
      if (!fromNode) return;
      addEdge({
        id: 'merge:' + t.id,
        kind: 'merge',
        from: 'task:' + t.id,
        to: 'branch',
        path: horizontalBezier(rightCenter(fromNode), leftCenter(branchNode)),
        outcome: t.mergeOutcome
      });
    });

    // question: awaiting task -> orchestrator.
    tasks.forEach(function (t) {
      if (!t || t.id == null || t.status !== 'awaiting') return;
      var fromNode = nodeById['task:' + t.id];
      if (!fromNode) return;
      addEdge({
        id: 'question:' + t.id,
        kind: 'question',
        from: 'task:' + t.id,
        to: 'orchestrator',
        path: verticalBezier(topCenter(fromNode), bottomCenter(orchestrator)),
        label: '提问'
      });
    });

    // active node ids.
    var activeSet = {};
    var activeNodeIds = [];
    function addActiveNode(id) {
      if (activeSet[id] || !nodeById[id]) return;
      activeSet[id] = true;
      activeNodeIds.push(id);
    }
    tasks.forEach(function (t) {
      if (t && ACTIVE_STATUSES[t.status]) addActiveNode('task:' + t.id);
    });
    var hasQuestion = tasks.some(function (t) { return t && t.status === 'awaiting'; });
    if (relayLog.length > 0 || hasQuestion) addActiveNode('orchestrator');
    if (relayLog.length > 0) {
      var last = relayLog[relayLog.length - 1];
      if (last) {
        addActiveNode('task:' + last.from);
        addActiveNode('task:' + last.to);
      }
    }
    if (activeNodeIds.length === 0) {
      tasks.forEach(function (t) { if (t && t.id != null) addActiveNode('task:' + t.id); });
    }

    // active edge ids: depends/merge touching an active node, all question
    // edges, and the most recent relay edge.
    var lastRelayEdgeId = relayLog.length ? 'relay:' + (relayLog.length - 1) : null;
    var activeEdgeSet = {};
    var activeEdgeIds = [];
    function addActiveEdge(id) {
      if (activeEdgeSet[id]) return;
      activeEdgeSet[id] = true;
      activeEdgeIds.push(id);
    }
    edges.forEach(function (e) {
      if ((e.kind === 'depends' || e.kind === 'merge') &&
          (activeSet[e.from] || activeSet[e.to])) addActiveEdge(e.id);
      if (e.kind === 'question') addActiveEdge(e.id);
      if (e.kind === 'relay' && e.id === lastRelayEdgeId) addActiveEdge(e.id);
    });

    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    nodes.forEach(function (n) {
      if (n.x < minX) minX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.x + n.w > maxX) maxX = n.x + n.w;
      if (n.y + n.h > maxY) maxY = n.y + n.h;
    });

    return {
      nodes: nodes,
      edges: edges,
      bounds: { x: minX, y: minY, width: maxX - minX, height: maxY - minY },
      layers: tasks.length ? (maxLayer + 1) : 0,
      activeNodeIds: activeNodeIds,
      activeEdgeIds: activeEdgeIds
    };
  }

  /**
   * Compute a camera transform { x, y, scale } for SVG transform
   * `translate(x, y) scale(scale)` (screen = world * scale + (x, y)).
   */
  function computeCamera(layout, viewport, options) {
    var opts = options || {};
    var padding = opts.padding == null ? 48 : Number(opts.padding);
    var minScale = opts.minScale == null ? 0.45 : Number(opts.minScale);
    var maxScale = opts.maxScale == null ? 1.6 : Number(opts.maxScale);
    if (!isFinite(padding)) padding = 48;
    if (!isFinite(minScale)) minScale = 0.45;
    if (!isFinite(maxScale)) maxScale = 1.6;
    if (minScale > maxScale) { var t = minScale; minScale = maxScale; maxScale = t; }

    var vw = Number(viewport && viewport.width);
    var vh = Number(viewport && viewport.height);
    if (!isFinite(vw) || vw < 0) vw = 0;
    if (!isFinite(vh) || vh < 0) vh = 0;

    var layoutNodes = asArray(layout && layout.nodes);
    if (layoutNodes.length === 0) return { x: 0, y: 0, scale: 1 };

    var byId = {};
    layoutNodes.forEach(function (n) { if (n && n.id != null) byId[n.id] = n; });

    var focusIds = Array.isArray(opts.focusIds) ? opts.focusIds
      : asArray(layout && layout.activeNodeIds);
    var targets = [];
    focusIds.forEach(function (id) { if (byId[id]) targets.push(byId[id]); });
    if (targets.length === 0) targets = layoutNodes.slice();

    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    targets.forEach(function (n) {
      if (n.x < minX) minX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.x + n.w > maxX) maxX = n.x + n.w;
      if (n.y + n.h > maxY) maxY = n.y + n.h;
    });
    var bw = maxX - minX;
    var bh = maxY - minY;
    var cx = (minX + maxX) / 2;
    var cy = (minY + maxY) / 2;

    var sx = bw > 0 ? (vw - 2 * padding) / bw : Infinity;
    var sy = bh > 0 ? (vh - 2 * padding) / bh : Infinity;
    var fit = Math.min(sx, sy);
    if (!isFinite(fit) || fit <= 0) fit = minScale;
    var scale = Math.max(minScale, Math.min(maxScale, fit));

    return {
      x: vw / 2 - cx * scale,
      y: vh / 2 - cy * scale,
      scale: scale
    };
  }

  return { computeLayout: computeLayout, computeCamera: computeCamera };
});
