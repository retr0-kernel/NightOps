#!/usr/bin/env node
/**
 * POST a demo alert directly to the Forge webTrigger (bypasses Worker).
 *
 *   export NIGHTOPS_WEBTRIGGER_URL="https://….webtrigger.atlassian.app/api/…"
 *   export NIGHTOPS_ALERT_SECRET="hex from first Worker connect (Forge KVS)"
 *
 * If secret is unset, ingest works only when the site has not connected a Worker yet.
 */
import crypto from 'node:crypto';

const url = process.env.NIGHTOPS_WEBTRIGGER_URL;
if (!url) {
  console.error('Set NIGHTOPS_WEBTRIGGER_URL (from forge webtrigger or getWebTriggerUrl resolver in dev).');
  process.exit(1);
}

const secret = process.env.NIGHTOPS_ALERT_SECRET;
const body = JSON.stringify({
  alertname: 'SmokeTest',
  service: 'payment-worker',
  severity: 'critical',
  status: 'firing',
  summary: 'NightOps smoke test alert',
  fingerprint: `smoke:${Date.now()}`,
  scenario: 'worker-down',
});

const headers = { 'Content-Type': 'application/json' };
if (secret) {
  headers['X-NightOps-Signature'] = crypto.createHmac('sha256', secret).update(body).digest('hex');
}

const res = await fetch(url, { method: 'POST', headers, body });
const text = await res.text();
console.log(`HTTP ${res.status}\n${text}`);

if (res.status === 202) {
  console.log('\n✓ Accepted — open Night Console timeline and Jira (label nightops-incident) within ~1 min.');
  process.exit(0);
}
if (res.status === 401) {
  console.error('\n✗ Invalid signature — set NIGHTOPS_ALERT_SECRET from Worker register handshake (or reconnect Worker).');
}
process.exit(res.ok ? 0 : 1);