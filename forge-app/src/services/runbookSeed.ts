/** Demo runbook bodies (Confluence storage HTML). Label nightops-runbook for TWG/search later. */

export interface RunbookSeed {
  service: string;
  title: string;
  storageHtml: string;
}

export const RUNBOOK_SEEDS: RunbookSeed[] = [
  {
    service: 'payment-worker',
    title: 'Runbook: payment-worker',
    storageHtml: `<h2>Symptoms</h2><p>Worker process not running; health check failing.</p>
<h2>Safe actions (L1)</h2><p>Restart payment-worker via orchestration API.</p>
<h2>Escalation</h2><p>If restart fails twice, page payments on-call.</p>
<p><em>Label: nightops-runbook</em></p>`,
  },
  {
    service: 'checkout-api',
    title: 'Runbook: checkout-api',
    storageHtml: `<h2>Symptoms</h2><p>Checkout errors after deploy; elevated 5xx.</p>
<h2>Rollback (L2)</h2><p>Rollback to previous release; requires approval in Night Console.</p>
<p><em>Label: nightops-runbook</em></p>`,
  },
  {
    service: 'unknown-service',
    title: 'Runbook: unknown-service',
    storageHtml: `<h2>When signature is unknown</h2><p>Do not auto-remediate. Escalate with full context.</p>
<p><em>Label: nightops-runbook</em></p>`,
  },
];