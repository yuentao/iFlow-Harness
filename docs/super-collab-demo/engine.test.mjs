import { test } from 'node:test';
import assert from 'node:assert/strict';

const mod = await import('./engine.js');
const api = (mod.default && typeof mod.default.createEngine === 'function')
  ? mod.default
  : globalThis.SuperCollabEngine;
const { createEngine } = api;

test('并发上限：最多 maxConcurrent 个任务同时 running', () => {
  const e = createEngine({ maxConcurrent: 2 });
  e.dispatchTask({ title: 'A' });
  e.dispatchTask({ title: 'B' });
  e.dispatchTask({ title: 'C' });
  const s = e.getState();
  assert.equal(s.stats.running, 2);
  assert.equal(s.stats.queued, 1);
  assert.equal(s.tasks[2].status, 'queued');

  for (let i = 0; i < 4; i++) e.step();
  const s2 = e.getState();
  assert.equal(s2.tasks[0].status, 'completed');
  assert.equal(s2.tasks[1].status, 'completed');
  assert.equal(s2.tasks[2].status, 'running');
});

test('依赖门控：依赖未完成不启动，完成后自动启动', () => {
  const e = createEngine({ maxConcurrent: 2 });
  const a = e.dispatchTask({ title: 'A' });
  const b = e.dispatchTask({ title: 'B', dependsOn: [a.title] });
  let s = e.getState();
  assert.deepEqual(s.tasks[1].dependsOn, [a.id]);
  assert.equal(s.tasks[1].status, 'queued');

  e.step();
  e.step();
  assert.equal(e.getState().tasks[1].status, 'queued');

  for (let i = 0; i < 2; i++) e.step();
  s = e.getState();
  assert.equal(s.tasks[0].status, 'completed');
  assert.equal(s.tasks[1].status, 'running');
});

test('sendMessage 记录中转并写入目标日志', () => {
  const e = createEngine();
  const a = e.dispatchTask({ title: 'A' });
  const b = e.dispatchTask({ title: 'B' });
  e.sendMessage(a.id, b.id, '请提供接口');
  const s = e.getState();
  assert.equal(s.relayLog.length, 1);
  assert.equal(s.relayLog[0].from, a.id);
  assert.equal(s.relayLog[0].to, b.id);
  assert.equal(s.relayLog[0].text, '请提供接口');
  assert.ok(s.relayLog[0].at >= 1);
  assert.ok(s.tasks[1].logs.includes('主会话转达：请提供接口'));
  assert.ok(!s.tasks[0].logs.includes('主会话转达：请提供接口'));
  assert.ok(s.events.some((ev) => ev.type === 'relayed'));
});

test('step 完成并写入 mergeOutcome 与 mergeLog', () => {
  const e = createEngine();
  e.dispatchTask({ title: 'A' });
  for (let i = 0; i < 4; i++) e.step();
  let s = e.getState();
  assert.equal(s.tasks[0].status, 'completed');
  assert.equal(s.tasks[0].progress, 100);
  assert.equal(s.tasks[0].mergeOutcome, 'auto-merged');
  assert.equal(s.mergeLog.length, 1);
  assert.equal(s.mergeLog[0].outcome, 'auto-merged');
  assert.ok(s.events.some((ev) => ev.type === 'merged'));

  const e2 = createEngine();
  e2.dispatchTask({ title: '存在冲突的任务' });
  for (let i = 0; i < 4; i++) e2.step();
  assert.equal(e2.getState().tasks[0].mergeOutcome, 'conflict');
});

test('retryTask：failed 任务重新排队/启动，保留 worktree', () => {
  const e = createEngine({ maxConcurrent: 1 });
  const a = e.dispatchTask({ title: 'A' });
  const branch = a.branch;
  assert.equal(e.cancelTask(a.id), true);
  let s = e.getState();
  assert.equal(s.tasks[0].status, 'failed');
  assert.ok(s.tasks[0].logs.includes('已取消'));

  assert.equal(e.retryTask(a.id), true);
  s = e.getState();
  assert.equal(s.tasks[0].status, 'running');
  assert.equal(s.tasks[0].progress, 0);
  assert.equal(s.tasks[0].mergeOutcome, null);
  assert.equal(s.tasks[0].branch, branch);
  assert.ok(s.tasks[0].logs.some((log) => log.includes('复用 worktree')));
});

test('reset 清空全部状态并重置自增 id', () => {
  const e = createEngine();
  e.dispatchTask({ title: 'A' });
  e.sendMessage('main', 'super-1', 'hi');
  e.step();
  e.reset();
  const s = e.getState();
  assert.equal(s.tasks.length, 0);
  assert.equal(s.relayLog.length, 0);
  assert.equal(s.mergeLog.length, 0);
  assert.equal(s.events.length, 0);
  assert.deepEqual(s.stats, { queued: 0, running: 0, awaiting: 0, completed: 0, failed: 0 });
  const t = e.dispatchTask({ title: 'B' });
  assert.equal(t.id, 'super-1');
});

test('getState 快照隔离：修改快照不影响内部状态', () => {
  const e = createEngine();
  e.dispatchTask({ title: 'A' });
  const s = e.getState();
  s.tasks[0].status = 'hacked';
  s.tasks[0].logs.push('hacked log');
  s.stats.running = 999;
  s.relayLog.push({ from: 'x' });
  const s2 = e.getState();
  assert.notEqual(s2.tasks[0].status, 'hacked');
  assert.ok(!s2.tasks[0].logs.includes('hacked log'));
  assert.notEqual(s2.stats.running, 999);
  assert.equal(s2.relayLog.length, 0);
});
