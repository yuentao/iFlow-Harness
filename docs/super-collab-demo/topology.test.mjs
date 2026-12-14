import { test } from 'node:test';
import assert from 'node:assert/strict';

const mod = await import('./topology.js');
const api = (mod.default && typeof mod.default.computeLayout === 'function')
  ? mod.default
  : globalThis.SuperCollabTopology;
const { computeLayout, computeCamera } = api;

function task(id, overrides) {
  return Object.assign({
    id: id,
    title: id,
    status: 'queued',
    progress: 0,
    dependsOn: [],
    branch: 'iflow/super/' + id,
    mergeOutcome: null,
    logs: []
  }, overrides || {});
}

function state(overrides) {
  return Object.assign({ tasks: [], relayLog: [], mergeLog: [], events: [], stats: {} }, overrides || {});
}

function byId(layout) {
  return Object.fromEntries(layout.nodes.map((n) => [n.id, n]));
}

test('依赖分层：后继节点 y 大于前置节点，layer 递增，未知依赖忽略', () => {
  const layout = computeLayout(state({ tasks: [
    task('a'),
    task('b', { dependsOn: ['a'] }),
    task('c', { dependsOn: ['b'] }),
    task('d', { dependsOn: ['ghost'] })
  ] }));
  const nodes = byId(layout);
  assert.ok(nodes['task:b'].y > nodes['task:a'].y);
  assert.ok(nodes['task:c'].y > nodes['task:b'].y);
  assert.equal(nodes['task:a'].layer, 0);
  assert.equal(nodes['task:b'].layer, 1);
  assert.equal(nodes['task:c'].layer, 2);
  assert.equal(nodes['task:d'].layer, 0);
  assert.equal(layout.layers, 3);
  assert.ok(layout.edges.some((e) => e.kind === 'depends' && e.from === 'task:a' && e.to === 'task:b'));
  assert.ok(!layout.edges.some((e) => e.kind === 'depends' && e.to === 'task:d'));
});

test('relay 边经主会话锚点，path 为合法双段 cubic bezier', () => {
  const layout = computeLayout(state({
    tasks: [task('a'), task('b')],
    relayLog: [{ from: 'a', to: 'b', text: '请提供接口', at: 1 }]
  }));
  const orch = byId(layout).orchestrator;
  const relay = layout.edges.find((e) => e.kind === 'relay');
  assert.ok(relay);
  assert.equal(relay.from, 'task:a');
  assert.equal(relay.to, 'task:b');
  assert.equal(relay.via, 'orchestrator');
  assert.equal(relay.message, '请提供接口');
  assert.ok(/^M /.test(relay.path));
  assert.equal((relay.path.match(/C/g) || []).length, 2);
  const anchor = String(orch.x + orch.w / 2) + ' ' + String(orch.y + orch.h);
  assert.ok(relay.path.includes(anchor), `path 应经过主会话底部锚点 ${anchor}`);
  const num = '[-\\d.]+';
  const pair = num + ' ' + num;
  const seg = 'C ' + pair + ', ' + pair + ', ' + pair;
  const re = new RegExp('^M ' + pair + ' ' + seg + ' ' + seg + '$');
  assert.ok(re.test(relay.path), `path 格式非法: ${relay.path}`);
});

test('merge 边：非空 mergeOutcome 生成 task -> branch 的边并去重', () => {
  const layout = computeLayout(state({ tasks: [
    task('a', { mergeOutcome: 'auto-merged' }),
    task('b', { mergeOutcome: 'conflict' }),
    task('c', { mergeOutcome: null })
  ] }));
  const merges = layout.edges.filter((e) => e.kind === 'merge');
  assert.equal(merges.length, 2);
  const from = Object.fromEntries(merges.map((e) => [e.from, e]));
  assert.equal(from['task:a'].to, 'branch');
  assert.equal(from['task:a'].outcome, 'auto-merged');
  assert.equal(from['task:b'].outcome, 'conflict');
  assert.ok(!from['task:c']);
  assert.ok(layout.nodes.some((n) => n.id === 'branch' && n.kind === 'branch'));
});

test('question 边：awaiting 任务生成 task -> orchestrator', () => {
  const layout = computeLayout(state({ tasks: [
    task('a', { status: 'awaiting' }),
    task('b', { status: 'running' })
  ] }));
  const qs = layout.edges.filter((e) => e.kind === 'question');
  assert.equal(qs.length, 1);
  assert.equal(qs[0].from, 'task:a');
  assert.equal(qs[0].to, 'orchestrator');
  assert.ok(/^M /.test(qs[0].path) && qs[0].path.includes(' C '));
  assert.ok(layout.activeNodeIds.includes('orchestrator'));
  assert.ok(layout.activeEdgeIds.includes('question:a'));
});

test('activeNodeIds/activeEdgeIds：活动任务、orchestrator、最近 relay 端点', () => {
  const layout = computeLayout(state({
    tasks: [
      task('a', { status: 'completed', mergeOutcome: 'auto-merged' }),
      task('b', { status: 'running', dependsOn: ['a'] }),
      task('c', { status: 'failed' }),
      task('d', { status: 'queued' })
    ],
    relayLog: [{ from: 'a', to: 'd', text: 'hi', at: 1 }]
  }));
  assert.ok(layout.activeNodeIds.includes('task:b'));
  assert.ok(layout.activeNodeIds.includes('task:c'));
  assert.ok(layout.activeNodeIds.includes('task:d')); // 最近 relay 端点
  assert.ok(layout.activeNodeIds.includes('orchestrator'));
  assert.ok(!layout.activeNodeIds.includes('task:a') === false); // relay from 端点
  assert.ok(layout.activeEdgeIds.length > 0);
  assert.ok(layout.activeEdgeIds.includes('depends:a->b'));
  assert.ok(layout.activeEdgeIds.includes('merge:a'));
  assert.ok(layout.activeEdgeIds.includes('relay:0'));
});

test('无活动时回退到全部任务节点；无任务时 active 为空', () => {
  const quiet = computeLayout(state({ tasks: [task('a'), task('b')] }));
  assert.deepEqual(quiet.activeNodeIds, ['task:a', 'task:b']);
  const empty = computeLayout(state());
  assert.deepEqual(empty.activeNodeIds, []);
});

test('节点无重叠且所有 id 唯一', () => {
  const layout = computeLayout(state({ tasks: [
    task('a'), task('b'), task('c', { dependsOn: ['a', 'b'] }),
    task('d', { dependsOn: ['c'] }), task('e'), task('f')
  ] }));
  const nodes = layout.nodes;
  function overlap(a, b) {
    return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  }
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      assert.ok(!overlap(nodes[i], nodes[j]), `重叠: ${nodes[i].id} / ${nodes[j].id}`);
    }
  }
  const ids = nodes.map((n) => n.id).concat(layout.edges.map((e) => e.id));
  assert.equal(new Set(ids).size, ids.length, 'id 必须唯一');
});

test('同层水平间距 >= 60，层垂直间距 >= 54', () => {
  const layout = computeLayout(state({ tasks: [task('a'), task('b'), task('c')] }));
  const nodes = byId(layout);
  const gap = nodes['task:b'].x - (nodes['task:a'].x + nodes['task:a'].w);
  assert.ok(gap >= 60, `水平间距 ${gap}`);
  const chain = computeLayout(state({ tasks: [task('a'), task('b', { dependsOn: ['a'] })] }));
  const cn = byId(chain);
  const vgap = cn['task:b'].y - (cn['task:a'].y + cn['task:a'].h);
  assert.ok(vgap >= 54, `垂直间距 ${vgap}`);
});

test('computeCamera：焦点中心映射到视口中心，scale 在范围内且不超 fit', () => {
  const layout = computeLayout(state({ tasks: [task('a'), task('b'), task('c')] }));
  const viewport = { width: 800, height: 600 };
  const cam = computeCamera(layout, viewport, {
    padding: 48, minScale: 0.45, maxScale: 1.6, focusIds: ['task:a', 'task:b']
  });
  const nodes = byId(layout);
  const a = nodes['task:a'], b = nodes['task:b'];
  const cx = (Math.min(a.x, b.x) + Math.max(a.x + a.w, b.x + b.w)) / 2;
  const cy = (Math.min(a.y, b.y) + Math.max(a.y + a.h, b.y + b.h)) / 2;
  assert.ok(cam.scale >= 0.45 && cam.scale <= 1.6);
  assert.ok(Math.abs(cx * cam.scale + cam.x - viewport.width / 2) < 1e-6);
  assert.ok(Math.abs(cy * cam.scale + cam.y - viewport.height / 2) < 1e-6);
  const cam2 = computeCamera(layout, viewport); // 默认使用 activeNodeIds
  assert.ok(cam2.scale >= 0.45 && cam2.scale <= 1.6);
});

test('computeCamera：无节点返回 { x:0, y:0, scale:1 }，scale 不超过 fit', () => {
  assert.deepEqual(computeCamera({ nodes: [] }, { width: 800, height: 600 }), { x: 0, y: 0, scale: 1 });
  const layout = computeLayout(state({ tasks: [task('a'), task('b')] }));
  const cam = computeCamera(layout, { width: 2000, height: 2000 }, { maxScale: 1.6 });
  assert.ok(cam.scale <= 1.6);
  const tight = computeCamera(layout, { width: 400, height: 300 }, { maxScale: 1.6 });
  assert.ok(tight.scale < 1.6, '大包围盒时 scale 应受 fit 限制');
});

test('空状态不崩：保留 orchestrator/branch，0 层，空 active', () => {
  const layout = computeLayout(state());
  assert.ok(layout.nodes.some((n) => n.id === 'orchestrator'));
  assert.ok(layout.nodes.some((n) => n.id === 'branch'));
  assert.equal(layout.nodes.filter((n) => n.kind === 'task').length, 0);
  assert.equal(layout.edges.length, 0);
  assert.equal(layout.layers, 0);
  assert.deepEqual(layout.activeNodeIds, []);
  assert.deepEqual(layout.activeEdgeIds, []);
  assert.ok(layout.bounds.width > 0 && layout.bounds.height > 0);
  const l2 = computeLayout(undefined);
  assert.ok(Array.isArray(l2.nodes));
  const cam = computeCamera(layout, { width: 800, height: 600 });
  assert.ok(cam.scale >= 0.45 && cam.scale <= 1.6);
});

test('computeLayout/computeCamera 不修改输入快照', () => {
  const s = state({
    tasks: [
      task('a', { status: 'running' }),
      task('b', { dependsOn: ['a'], mergeOutcome: 'auto-merged' })
    ],
    relayLog: [{ from: 'a', to: 'b', text: 'hi', at: 1 }]
  });
  const before = JSON.stringify(s);
  const layout = computeLayout(s);
  assert.equal(JSON.stringify(s), before);
  const layoutBefore = JSON.stringify(layout);
  computeCamera(layout, { width: 800, height: 600 });
  assert.equal(JSON.stringify(layout), layoutBefore);
});
