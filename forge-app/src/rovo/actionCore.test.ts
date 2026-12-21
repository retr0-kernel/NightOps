import test from 'node:test';
import assert from 'node:assert/strict';
import { parseScenario } from './actionCore';

test('parseScenario rejects empty and garbage', () => {
  assert.equal(parseScenario(undefined), null);
  assert.equal(parseScenario(''), null);
  assert.equal(parseScenario('fire-everything'), null);
});

test('parseScenario accepts all demo scenarios', () => {
  for (const s of ['worker-down', 'bad-deploy', 'unknown']) {
    assert.equal(parseScenario(s), s);
  }
});