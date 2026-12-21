/**
 * Shared logic for Rovo actions, rovo:mcp tools, and resolvers.
 */
import type { ChaosScenario } from '../types';
import { alertFromScenario } from '../investigation/scenarios';
import { acceptAlert } from '../orchestrator/ingest';
import { getConfig, listApprovals, listIncidents } from '../storage/store';
import { runInvestigation } from '../investigation/runInvestigation';
import { remediateAfterApproval } from '../orchestrator/approveRemediation';
import { enqueueIncidentJob } from '../queue/incidentQueue';
import { saveApprovals } from '../storage/store';
import { kvs } from '@forge/kvs';
import { KVS_LATEST_HANDOVER } from '../storage/keys';

const SCENARIOS: ChaosScenario[] = ['worker-down', 'bad-deploy', 'unknown'];

export function parseScenario(raw: string | undefined): ChaosScenario | null {
  if (raw && SCENARIOS.includes(raw as ChaosScenario)) return raw as ChaosScenario;
  return null;
}

export async function coreSimulateIncident(scenario: ChaosScenario) {
  const config = await getConfig();
  if (!config.setupComplete) {
    return { ok: false, error: 'NightOps setup incomplete. Run setup in Night Console first.' };
  }
  const { incidentId } = await acceptAlert(alertFromScenario(scenario));
  return { ok: true, incidentId, scenario, message: `Enqueued incident ${incidentId}` };
}

export async function coreListOpenIncidents() {
  const incidents = await listIncidents();
  const open = incidents.filter((i) => !['resolved'].includes(i.status));
  return {
    ok: true,
    count: open.length,
    incidents: open.map((i) => ({
      id: i.id,
      jiraKey: i.jiraKey,
      service: i.service,
      status: i.status,
      level: i.investigation?.proposedLevel,
      wakeScore: i.wakeScore,
    })),
  };
}

export async function coreInvestigateService(service: string, scenario?: string) {
  const config = await getConfig();
  const scen = parseScenario(scenario) ?? 'worker-down';
  const alert = { ...alertFromScenario(scen), service, alertname: `investigate-${service}` };
  const investigation = await runInvestigation(alert, config);
  return { ok: true, service, investigation };
}

export async function coreSearchRunbooks(service?: string) {
  const config = await getConfig();
  const runbooks = config.runbooks ?? [];
  const filtered = service
    ? runbooks.filter((r) => r.service === service || r.title.toLowerCase().includes(service.toLowerCase()))
    : runbooks;
  return { ok: true, runbooks: filtered };
}

export async function coreApproveRemediation(approvalId: string, approved: boolean) {
  const approvals = await listApprovals();
  const idx = approvals.findIndex((a) => a.id === approvalId);
  if (idx === -1) return { ok: false, error: 'Approval not found' };
  const approval = approvals[idx];
  if (!approved) {
    approvals.splice(idx, 1);
    await saveApprovals(approvals);
    return { ok: true, incidentId: approval.incidentId, approved: false };
  }
  approvals.splice(idx, 1);
  await saveApprovals(approvals);
  await remediateAfterApproval(approval.incidentId);
  await enqueueIncidentJob({ job: 'VERIFY_INCIDENT', incidentId: approval.incidentId }, 2);
  return { ok: true, incidentId: approval.incidentId, approved: true };
}

export async function coreGetHandover() {
  const stored = (await kvs.get(KVS_LATEST_HANDOVER)) as Record<string, unknown> | undefined;
  if (!stored) {
    return { ok: false, summary: 'No handover published yet. Use Close night shift in Console.' };
  }
  return { ok: true, ...stored };
}

export async function coreIncidentBrief(issueKey: string) {
  const incidents = await listIncidents();
  const row = incidents.find((i) => i.jiraKey === issueKey);
  if (!row) return { ok: false, error: `No NightOps incident linked to ${issueKey}` };
  return {
    ok: true,
    incidentId: row.id,
    jiraKey: row.jiraKey,
    status: row.status,
    service: row.service,
    investigation: row.investigation,
    remediationMode: row.remediationMode,
  };
}