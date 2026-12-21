import type { AlertPayload, InvestigationResult, NightOpsConfig } from '../types';
import { scenarioForService } from './scenarios';
import { searchPastNightOpsIncidents } from '../services/jiraIssues';

export async function runInvestigation(
  alert: AlertPayload,
  config: NightOpsConfig,
): Promise<InvestigationResult> {
  const scenario = alert.scenario ?? scenarioForService(alert.service);

  const runbook = config.runbooks?.find((r) => r.service === alert.service);
  const runbookTitle = runbook?.title ?? `Runbook for ${alert.service}`;
  const runbookUrl = runbook?.url;

  const reasoning: string[] = [
    `Alert "${alert.alertname}" for service ${alert.service} (${alert.severity}).`,
  ];

  if (!config.setupComplete || !config.projectKey) {
    reasoning.push('NightOps setup incomplete — complete setup in Console before running incidents.');
  } else {
    reasoning.push(`Recording incidents in Jira project ${config.projectKey}.`);
  }

  if (runbookUrl) {
    reasoning.push(`Matched Confluence runbook: ${runbookTitle}.`);
  } else if (config.confluenceSpaceKey) {
    reasoning.push('No provisioned runbook page for this service; using scenario rules only.');
  }

  const pastIncidents = config.setupComplete
    ? await searchPastNightOpsIncidents(config, alert.service, 3)
    : [];

  if (pastIncidents.length > 0) {
    reasoning.push(
      `Found ${pastIncidents.length} prior NightOps incident(s) for ${alert.service} in Jira.`,
    );
  } else {
    reasoning.push('No prior labeled NightOps incidents for this service in Jira.');
  }

  let proposedLevel: InvestigationResult['proposedLevel'] = 'L4';
  let confidence = 0.55;

  if (scenario === 'worker-down') {
    proposedLevel = 'L1';
    confidence = pastIncidents.length > 0 ? 0.9 : 0.85;
  } else if (scenario === 'bad-deploy') {
    proposedLevel = 'L2';
    confidence = pastIncidents.length > 0 ? 0.86 : 0.8;
  } else if (scenario === 'unknown') {
    proposedLevel = 'L4';
    confidence = 0.4;
  }

  return {
    confidence,
    rootCause:
      scenario === 'worker-down'
        ? 'Payment worker process crashed; health check failing.'
        : scenario === 'bad-deploy'
          ? 'Checkout API regression after recent deploy.'
          : 'Failure signature unknown — needs human context.',
    reasoning,
    runbookTitle,
    runbookUrl,
    pastIncidents,
    owner: {
      displayName: `${alert.service} service owner (from project context)`,
    },
    proposedLevel,
  };
}