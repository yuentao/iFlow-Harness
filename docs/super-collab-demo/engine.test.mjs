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

test('askQuestion/answerQuestion：仅 running 可提问，回答恢复运行并记日志/事件', () => {
  const e = createEngine();
  const a = e.dispatchTask({ title: 'A' });
  assert.equal(e.askQuestion(a.id, '请确认接口'), true);
  let s = e.getState();
  assert.equal(s.tasks[0].status, 'awaiting');
  assert.ok(s.tasks[0].logs.includes('子会话提问：请确认接口'));
  assert.ok(s.events.some((ev) => ev.type === 'question'));

  assert.equal(e.askQuestion(a.id, '再问一次'), false);
  assert.equal(e.askQuestion('super-999', '无效'), false);

  assert.equal(e.answerQuestion(a.id, '好的'), true);
  s = e.getState();
  assert.equal(s.tasks[0].status, 'running');
  assert.ok(s.tasks[0].logs.includes('主会话回答：好的'));
  assert.ok(s.events.some((ev) => ev.type === 'answered' && ev.text.includes('好的')));
  assert.equal(e.answerQuestion(a.id, '重复回答'), false);
});

test('awaiting 不推进进度且不计入 running 并发数', () => {
  const e = createEngine({ maxConcurrent: 1 });
  const a = e.dispatchTask({ title: 'A' });
  e.step();
  e.askQuestion(a.id, 'q');
  let s = e.getState();
  assert.equal(s.stats.running, 0);
  assert.equal(s.stats.awaiting, 1);
  const progress = s.tasks[0].progress;
  for (let i = 0; i < 5; i++) e.step();
  s = e.getState();
  assert.equal(s.tasks[0].progress, progress);

  e.dispatchTask({ title: 'B' });
  assert.equal(e.getState().tasks[1].status, 'running');
});

test('answerQuestion：并发已满时转 queued，槽释放后由 step 自动启动', () => {
  const e = createEngine({ maxConcurrent: 1 });
  const a = e.dispatchTask({ title: 'A' });
  e.dispatchTask({ title: 'B' });
  e.askQuestion(a.id, 'q');
  e.step();
  assert.equal(e.getState().tasks[1].status, 'running');

  assert.equal(e.answerQuestion(a.id, 'answer'), true);
  let s = e.getState();
  assert.equal(s.tasks[0].status, 'queued');
  assert.equal(s.stats.running, 1);
  assert.equal(s.stats.queued, 1);

  for (let i = 0; i < 4; i++) e.step();
  s = e.getState();
  assert.equal(s.tasks[1].status, 'completed');
  assert.equal(s.tasks[0].status, 'running');
});

test('failTask：running 失败释放槽并启动 queued，记录原因与 failed 事件', () => {
  const e = createEngine({ maxConcurrent: 1 });
  const a = e.dispatchTask({ title: 'A' });
  e.dispatchTask({ title: 'B' });
  assert.equal(e.failTask(a.id), true);
  let s = e.getState();
  assert.equal(s.tasks[0].status, 'failed');
  assert.ok(s.tasks[0].logs.includes('子会话异常退出'));
  assert.ok(s.events.some((ev) => ev.type === 'failed'));
  assert.equal(s.tasks[1].status, 'running');

  assert.equal(e.failTask('super-999', 'x'), false);
  assert.equal(e.failTask(a.id, 'again'), false);
  const c = e.dispatchTask({ title: 'C' });
  assert.equal(e.failTask(c.id, '排队被中止'), true);
  s = e.getState();
  assert.equal(s.tasks[2].status, 'failed');
  assert.ok(s.tasks[2].logs.includes('排队被中止'));
});

test('cancelTask：覆盖 running/queued/awaiting 与无效调用保护', () => {
  const e = createEngine({ maxConcurrent: 1 });
  const a = e.dispatchTask({ title: 'A' });
  e.dispatchTask({ title: 'B' });
  assert.equal(e.cancelTask(a.id), true);
  let s = e.getState();
  assert.equal(s.tasks[0].status, 'failed');
  assert.ok(s.tasks[0].logs.includes('已取消'));
  assert.ok(s.events.some((ev) => ev.type === 'cancelled'));
  assert.equal(s.tasks[1].status, 'running');
  assert.equal(e.cancelTask('super-999'), false);

  for (let i = 0; i < 4; i++) e.step();
  assert.equal(e.getState().tasks[1].status, 'completed');
  assert.equal(e.cancelTask(e.getState().tasks[1].id), false);

  e.reset();
  const c = e.dispatchTask({ title: 'C' });
  assert.equal(e.askQuestion(c.id, 'q'), true);
  assert.equal(e.cancelTask(c.id), true);
  assert.equal(e.getState().tasks[0].status, 'failed');
});

test('resolveConflict：仅 completed + conflict 生效，追加 mergeLog 与事件', () => {
  const e = createEngine();
  const a = e.dispatchTask({ title: '存在冲突的任务' });
  assert.equal(e.resolveConflict(a.id), false);
  for (let i = 0; i < 4; i++) e.step();
  let s = e.getState();
  assert.equal(s.tasks[0].mergeOutcome, 'conflict');
  assert.equal(e.resolveConflict(a.id), true);
  s = e.getState();
  assert.equal(s.tasks[0].mergeOutcome, 'merged-by-child');
  assert.ok(s.tasks[0].logs.includes('合并子会话已解决冲突并合入'));
  assert.equal(s.mergeLog.length, 2);
  assert.equal(s.mergeLog[1].outcome, 'merged-by-child');
  assert.ok(s.events.some((ev) => ev.type === 'conflict-resolved'));
  assert.equal(e.resolveConflict(a.id), false);

  const e2 = createEngine();
  const b = e2.dispatchTask({ title: '普通任务' });
  for (let i = 0; i < 4; i++) e2.step();
  assert.equal(e2.resolveConflict(b.id), false);
  assert.equal(e2.getState().tasks[0].mergeOutcome, 'auto-merged');
});

test('retryTask：依赖未满足时保持 queued，满足后由 step 启动', () => {
  const e = createEngine({ maxConcurrent: 2 });
  const a = e.dispatchTask({ title: 'A' });
  const b = e.dispatchTask({ title: 'B', dependsOn: [a.title] });
  e.cancelTask(a.id);
  e.cancelTask(b.id);
  const branch = e.getState().tasks[1].branch;
  assert.equal(e.retryTask(b.id), true);
  let s = e.getState();
  assert.equal(s.tasks[1].status, 'queued');
  assert.equal(s.tasks[1].branch, branch);
  assert.ok(s.tasks[1].logs.some((log) => log.includes('主会话重试')));

  assert.equal(e.retryTask(a.id), true);
  for (let i = 0; i < 4; i++) e.step();
  s = e.getState();
  assert.equal(s.tasks[0].status, 'completed');
  assert.equal(s.tasks[1].status, 'running');
});

test('mergeOutcome：autoMerge=false 时为 no-merge-needed', () => {
  const e = createEngine({ autoMerge: false });
  e.dispatchTask({ title: '普通任务' });
  for (let i = 0; i < 4; i++) e.step();
  assert.equal(e.getState().tasks[0].mergeOutcome, 'no-merge-needed');
});

test('sendMessage：awaiting 任务也收到中转消息并记录事件字段', () => {
  const e = createEngine();
  const a = e.dispatchTask({ title: 'A' });
  const b = e.dispatchTask({ title: 'B' });
  e.askQuestion(b.id, 'q');
  const msg = e.sendMessage(a.id, b.id, '这是回答');
  assert.equal(msg.from, a.id);
  assert.equal(msg.to, b.id);
  assert.equal(msg.text, '这是回答');
  assert.ok(e.getState().tasks[1].logs.includes('主会话转达：这是回答'));
  assert.ok(e.getState().events.some((ev) => ev.type === 'relayed' && ev.text.includes('这是回答')));
});
