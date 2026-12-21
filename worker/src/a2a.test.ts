import test from 'node:test';
import assert from 'node:assert/strict';
import { buildA2aJsonRpcResponse } from './a2a';

test('SendMessage returns completed task', () => {
  const out = buildA2aJsonRpcResponse({
    jsonrpc: '2.0',
    method: 'SendMessage',
    id: 1,
    params: { message: { taskId: 't-1', parts: [{ kind: 'text', text: 'hi' }] } },
  });
  assert.equal(out.id, 1);
  const task = (out.result as { task: { status: { state: string } } }).task;
  assert.equal(task.status.state, 'completed');
});

test('unknown method yields JSON-RPC error', () => {
  const out = buildA2aJsonRpcResponse({ method: 'nope', id: 'x' });
  assert.ok('error' in out);
});