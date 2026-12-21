/** Rovo action + MCP tool handlers (payload only). */
import {
  coreApproveRemediation,
  coreGetHandover,
  coreIncidentBrief,
  coreInvestigateService,
  coreListOpenIncidents,
  coreSearchRunbooks,
  coreSimulateIncident,
  parseScenario,
} from './actionCore';

type Payload = Record<string, unknown>;

function str(p: Payload, key: string): string | undefined {
  const v = p[key];
  return typeof v === 'string' ? v : undefined;
}

export async function simulateIncident(payload: Payload) {
  const scenario = parseScenario(str(payload, 'scenario'));
  if (!scenario) return JSON.stringify({ ok: false, error: 'scenario must be worker-down, bad-deploy, or unknown' });
  return JSON.stringify(await coreSimulateIncident(scenario));
}

export async function listOpenIncidents(_payload: Payload) {
  return JSON.stringify(await coreListOpenIncidents());
}

export async function approveRemediation(payload: Payload) {
  const approvalId = str(payload, 'approvalId');
  if (!approvalId) return JSON.stringify({ ok: false, error: 'approvalId required' });
  const approved = payload.approved !== false;
  return JSON.stringify(await coreApproveRemediation(approvalId, approved));
}

export async function getHandover(_payload: Payload) {
  return JSON.stringify(await coreGetHandover());
}

export async function investigateService(payload: Payload) {
  const service = str(payload, 'service');
  if (!service) return JSON.stringify({ ok: false, error: 'service required' });
  return JSON.stringify(await coreInvestigateService(service, str(payload, 'scenario')));
}

export async function searchRunbooks(payload: Payload) {
  return JSON.stringify(await coreSearchRunbooks(str(payload, 'service')));
}

export async function incidentBrief(payload: Payload) {
  const ctx = payload as { issueKey?: string; context?: { jira?: { issueKey?: string } } };
  const key = ctx.issueKey ?? ctx.context?.jira?.issueKey;
  if (!key) return JSON.stringify({ ok: false, error: 'issueKey required (or open from a Jira issue)' });
  return JSON.stringify(await coreIncidentBrief(key));
}