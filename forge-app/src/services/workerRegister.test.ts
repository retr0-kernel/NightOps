import assert from 'node:assert/strict';
import test from 'node:test';
import { isAllowedWebTriggerUrl } from './workerRegister';

test('isAllowedWebTriggerUrl accepts production webtrigger host', () => {
  assert.equal(
    isAllowedWebTriggerUrl('https://abc123.webtrigger.atlassian.app/api/foo'),
    true,
  );
});

test('isAllowedWebTriggerUrl accepts development hello host', () => {
  assert.equal(
    isAllowedWebTriggerUrl(
      'https://81abfb23-cb2b-4896-978c-98d1aa157ea9.hello.atlassian-dev.net/x1/token',
    ),
    true,
  );
});

test('isAllowedWebTriggerUrl rejects arbitrary hosts', () => {
  assert.equal(isAllowedWebTriggerUrl('https://evil.example.com/hook'), false);
  assert.equal(isAllowedWebTriggerUrl('http://x.webtrigger.atlassian.app/hook'), false);
});