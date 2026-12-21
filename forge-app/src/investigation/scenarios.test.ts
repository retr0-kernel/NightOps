import test from 'node:test';
import assert from 'node:assert/strict';
import { alertFromScenario, scenarioForService } from './scenarios';
import { parseScenario } from '../rovo/actionCore';

test('scenarioForService maps demo services', () => {
  assert.equal(scenarioForService('payment-worker'), 'worker-down');
  assert.equal(scenarioForService('checkout-api'), 'bad-deploy');
  assert.equal(scenarioForService('unknown-service'), 'unknown');
  assert.equal(scenarioForService('other'), undefined);
});

test('alertFromScenario includes scenario fingerprint', () => {
  const a = alertFromScenario('bad-deploy');
  assert.equal(a.service, 'checkout-api');
  assert.equal(a.scenario, 'bad-deploy');
  assert.match(a.fingerprint ?? '', /bad-deploy/);
});

test('parseScenario accepts only known values', () => {
  assert.equal(parseScenario('worker-down'), 'worker-down');
  assert.equal(parseScenario('invalid'), null);
});