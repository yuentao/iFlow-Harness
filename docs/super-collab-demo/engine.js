(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module && module.exports) {
    module.exports = api;
  } else {
    root.SuperCollabEngine = api;
  }
  if (typeof globalThis !== 'undefined' && typeof globalThis.SuperCollabEngine === 'undefined') {
    globalThis.SuperCollabEngine = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  function clone(value) {
    if (Array.isArray(value)) return value.map(clone);
    if (value && typeof value === 'object') {
      var out = {};
      Object.keys(value).forEach(function (key) { out[key] = clone(value[key]); });
      return out;
    }
    return value;
  }

  function slugify(title) {
    var s = String(title == null ? '' : title).trim().toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, '');
    return s || 'task';
  }

  function createEngine(options) {
    var opts = options || {};
    var maxConcurrent = opts.maxConcurrent == null ? 2 : opts.maxConcurrent;
    var autoMerge = opts.autoMerge == null ? true : !!opts.autoMerge;

    var tasks = [];
    var relayLog = [];
    var mergeLog = [];
    var events = [];
    var listeners = [];
    var seq = 0;
    var nextId = 1;

    function now() { return ++seq; }

    function pushEvent(type, text) {
      events.push({ type: type, text: text, at: now() });
    }

    function notify() {
      listeners.slice().forEach(function (listener) {
        try { listener(getState()); } catch (err) { /* isolate listener failures */ }
      });
    }

    function findTask(id) {
      for (var i = 0; i < tasks.length; i++) if (tasks[i].id === id) return tasks[i];
      return null;
    }

    function resolveReference(ref) {
      var byId = findTask(ref);
      if (byId) return byId.id;
      for (var i = 0; i < tasks.length; i++) if (tasks[i].title === ref) return tasks[i].id;
      return ref;
    }

    function countRunning() {
      var n = 0;
      for (var i = 0; i < tasks.length; i++) if (tasks[i].status === 'running') n++;
      return n;
    }

    function depsSatisfied(task) {
      for (var i = 0; i < task.dependsOn.length; i++) {
        var dep = findTask(task.dependsOn[i]);
        if (!dep || dep.status !== 'completed') return false;
      }
      return true;
    }

    function startTask(task) {
      if (task.status !== 'queued') return false;
      task.status = 'running';
      task.logs.push('任务已启动，工作树 ' + task.branch);
      pushEvent('started', '任务 ' + task.title + ' 启动（' + task.id + '）');
      return true;
    }

    function startReadyTasks() {
      var changed = false;
      for (;;) {
        if (countRunning() >= maxConcurrent) break;
        var candidate = null;
        for (var i = 0; i < tasks.length; i++) {
          if (tasks[i].status === 'queued' && depsSatisfied(tasks[i])) { candidate = tasks[i]; break; }
        }
        if (!candidate) break;
        startTask(candidate);
        changed = true;
      }
      return changed;
    }

    function completeTask(task) {
      task.status = 'completed';
      task.progress = 100;
      if (task.title.indexOf('冲突') !== -1) {
        task.mergeOutcome = 'conflict';
      } else if (!autoMerge) {
        task.mergeOutcome = 'no-merge-needed';
      } else {
        task.mergeOutcome = 'auto-merged';
      }
      task.logs.push('任务完成，合并结果：' + task.mergeOutcome);
      pushEvent('completed', '任务 ' + task.title + ' 完成');
      mergeLog.push({ taskId: task.id, branch: task.branch, outcome: task.mergeOutcome, at: now() });
      pushEvent('merged', '任务 ' + task.title + ' 合并：' + task.mergeOutcome);
    }

    function dispatchTask(input) {
      var spec = input || {};
      var title = spec.title == null ? '' : String(spec.title);
      var rawDeps = spec.dependsOn == null ? [] : spec.dependsOn;
      if (!Array.isArray(rawDeps)) rawDeps = [rawDeps];
      var resolved = rawDeps.map(function (dep) { return resolveReference(dep); });
      var id = 'super-' + (nextId++);
      var task = {
        id: id,
        title: title,
        status: 'queued',
        progress: 0,
        dependsOn: resolved,
        branch: 'iflow/super/' + slugify(title) + '-' + id,
        mergeOutcome: null,
        logs: ['任务已创建：' + title]
      };
      tasks.push(task);
      pushEvent('dispatched', '已分派任务 ' + title + '（' + id + '）');
      if (depsSatisfied(task) && countRunning() < maxConcurrent) startTask(task);
      notify();
      return task;
    }

    function step(deltaMs) {
      var inc = deltaMs == null ? 25 : Number(deltaMs);
      if (!isFinite(inc) || inc < 0) inc = 0;
      var changed = false;
      for (var i = 0; i < tasks.length; i++) {
        var task = tasks[i];
        if (task.status !== 'running') continue;
        task.progress = Math.min(100, task.progress + inc);
        changed = true;
        if (task.progress >= 100) completeTask(task);
      }
      if (startReadyTasks()) changed = true;
      if (changed) notify();
    }

    function sendMessage(fromId, toId, text) {
      var message = { from: fromId, to: toId, text: text, at: now() };
      relayLog.push(message);
      var target = findTask(toId);
      if (target) target.logs.push('主会话转达：' + text);
      pushEvent('relayed', '主会话转达 ' + fromId + ' → ' + toId + '：' + text);
      notify();
      return message;
    }

    function askQuestion(taskId, text) {
      var task = findTask(taskId);
      if (!task || task.status !== 'running') return false;
      task.status = 'awaiting';
      task.logs.push('子会话提问：' + text);
      pushEvent('question', '任务 ' + task.title + ' 提问：' + text);
      notify();
      return true;
    }

    function answerQuestion(taskId, answer) {
      var task = findTask(taskId);
      if (!task) return false;
      task.logs.push('主会话回答：' + answer);
      if (task.status === 'awaiting') {
        task.status = countRunning() < maxConcurrent ? 'running' : 'queued';
        pushEvent('answered', '任务 ' + task.title + ' 收到答复：' + answer);
        notify();
        return true;
      }
      notify();
      return false;
    }

    function retryTask(taskId) {
      var task = findTask(taskId);
      if (!task || task.status !== 'failed') return false;
      task.progress = 0;
      task.mergeOutcome = null;
      task.status = 'queued';
      task.logs.push('主会话重试，复用 worktree ' + task.branch);
      pushEvent('retried', '任务 ' + task.title + ' 重新排队');
      if (depsSatisfied(task) && countRunning() < maxConcurrent) {
        startTask(task);
      } else {
        startReadyTasks();
      }
      notify();
      return true;
    }

    function failTask(taskId, reason) {
      var task = findTask(taskId);
      if (!task || (task.status !== 'running' && task.status !== 'queued')) return false;
      var wasRunning = task.status === 'running';
      var detail = reason == null ? '子会话异常退出' : String(reason);
      task.status = 'failed';
      task.logs.push(detail);
      pushEvent('failed', '任务 ' + task.title + ' 失败：' + detail);
      if (wasRunning) startReadyTasks();
      notify();
      return true;
    }

    function cancelTask(taskId) {
      var task = findTask(taskId);
      if (!task || (task.status !== 'running' && task.status !== 'queued' && task.status !== 'awaiting')) return false;
      task.status = 'failed';
      task.logs.push('已取消');
      pushEvent('cancelled', '任务 ' + task.title + ' 已取消');
      startReadyTasks();
      notify();
      return true;
    }

    function resolveConflict(taskId) {
      var task = findTask(taskId);
      if (!task || task.status !== 'completed' || task.mergeOutcome !== 'conflict') return false;
      task.mergeOutcome = 'merged-by-child';
      task.logs.push('合并子会话已解决冲突并合入');
      mergeLog.push({ taskId: task.id, branch: task.branch, outcome: 'merged-by-child', at: now() });
      pushEvent('conflict-resolved', '任务 ' + task.title + ' 冲突已由合并子会话解决并合入');
      notify();
      return true;
    }

    function getState() {
      var stats = { queued: 0, running: 0, awaiting: 0, completed: 0, failed: 0 };
      tasks.forEach(function (task) {
        if (Object.prototype.hasOwnProperty.call(stats, task.status)) stats[task.status]++;
      });
      return {
        tasks: clone(tasks),
        relayLog: clone(relayLog),
        mergeLog: clone(mergeLog),
        events: clone(events),
        stats: stats
      };
    }

    function subscribe(listener) {
      if (typeof listener !== 'function') return function () {};
      listeners.push(listener);
      return function () {
        var idx = listeners.indexOf(listener);
        if (idx !== -1) listeners.splice(idx, 1);
      };
    }

    function reset() {
      tasks = [];
      relayLog = [];
      mergeLog = [];
      events = [];
      seq = 0;
      nextId = 1;
      notify();
    }

    return {
      createEngine: createEngine,
      dispatchTask: dispatchTask,
      step: step,
      sendMessage: sendMessage,
      askQuestion: askQuestion,
      answerQuestion: answerQuestion,
      failTask: failTask,
      retryTask: retryTask,
      cancelTask: cancelTask,
      resolveConflict: resolveConflict,
      getState: getState,
      subscribe: subscribe,
      reset: reset
    };
  }

  return { createEngine: createEngine };
});
