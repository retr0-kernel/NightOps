import Resolver from '@forge/resolver';
import api, { route, webTrigger } from '@forge/api';
import type { ChaosScenario, IncidentRecord } from '../types';
import { runInvestigation } from '../investigation/runInvestigation';
import { alertFromScenario } from '../investigation/scenarios';
import { acceptAlert } from '../orchestrator/ingest';
import {
  appendAudit,
  getConfig,
  getIncident,
  getTimeline,
  listApprovals,
  listIncidents,
  saveApprovals,
  setConfig,
} from '../storage/store';
import { connectWorker, triggerWorkerChaos } from '../services/workerRegister';
import { kvs } from '@forge/kvs';
import { KVS_ISSUE_MAP_PREFIX, KVS_LATEST_FORECAST, KVS_LATEST_HANDOVER } from '../storage/keys';
import { enrichIncidentMeta, incidentTitle } from '../utils/wakeReason';
import { CHAOS_HINTS } from '../constants/chaosHints';
import { NIGHTOPS_DEMO_WORKER_URL } from '../constants/deploy';
import {
  createForecastPage,
  createHandoverPage,
  provisionNightOpsConfluence,
} from '../services/confluencePages';
import { jiraFilterUrl } from '../services/jiraIssues';

const resolver = new Resolver();

resolver.define('getSetupStatus', async () => {
  const config = await getConfig();
  return {
    setupComplete: config.setupComplete,
    workerConnected: config.workerConnected,
    projectKey: config.projectKey,
    confluenceSpaceKey: config.confluenceSpaceKey,
    runbookPageIds: config.runbooks?.map((r) => r.pageId) ?? config.runbookPageIds,
    workerBaseUrl: config.workerBaseUrl,
    suggestedWorkerBaseUrl: NIGHTOPS_DEMO_WORKER_URL,
    handoverParentUrl: config.handoverParentUrl,
    cloudId: config.cloudId,
    chaosHints: config.workerConnected ? CHAOS_HINTS : undefined,
  };
});

resolver.define('setupNightOpsDemo', async (req: {
  payload: { projectKey?: string; confluenceSpaceKey: string; createProject?: boolean };
}) => {
  const key = req.payload.projectKey?.trim();
  const confluenceSpaceKey = req.payload.confluenceSpaceKey?.trim();
  if (!key || !confluenceSpaceKey) {
    return { ok: false, error: 'projectKey and confluenceSpaceKey are required.' };
  }

  const provisioned = await provisionNightOpsConfluence(confluenceSpaceKey, await getConfig());
  if (!provisioned || provisioned.runbooks.length === 0) {
    return {
      ok: false,
      error:
        'Could not create NightOps pages in Confluence. Check space key and write:page:confluence scope.',
    };
  }

  await setConfig({
    setupComplete: true,
    projectKey: key,
    confluenceSpaceKey,
    confluenceSpaceId: provisioned.confluenceSpaceId,
    handoverParentPageId: provisioned.handoverParentPageId,
    handoverParentUrl: provisioned.handoverParentUrl,
    runbooks: provisioned.runbooks,
    runbookPageIds: provisioned.runbooks.map((r) => r.pageId),
    siteUrl: provisioned.siteUrl,
  });

  await appendAudit({ type: 'system', title: `NightOps setup complete (project ${key})` });

  return {
    ok: true,
    projectKey: key,
    runbookUrls: provisioned.runbooks.map((r) => ({ title: r.title, url: r.url })),
    handoverParentUrl: provisioned.handoverParentUrl,
  };
});

resolver.define('connectDemoWorker', async (req: {
  payload: { workerBaseUrl: string };
  context: { cloudId?: string; installContext?: string };
}) => {
  const cloudId = req.context.cloudId ?? req.context.installContext?.split('/')[3];
  if (!cloudId) {
    return { ok: false, workerConnected: false, cloudId: '', chaosHints: [], error: 'Missing cloudId' };
  }
  const result = await connectWorker(req.payload.workerBaseUrl, cloudId);

  return {
    ok: result.ok,
    workerConnected: result.workerConnected,
    cloudId,
    chaosHints: CHAOS_HINTS,
    error: result.error,
  };
});

async function startIncidentFromScenario(scenario: ChaosScenario): Promise<{
  accepted: boolean;
  incidentId?: string;
  message?: string;
  error?: string;
}> {
  const config = await getConfig();
  if (!config.setupComplete || !config.projectKey) {
    return {
      accepted: false,
      error: 'Complete NightOps setup (Jira project + Confluence space) before running incidents.',
    };
  }
  const alert = alertFromScenario(scenario);
  const { incidentId } = await acceptAlert(alert);
  return { accepted: true, incidentId, message: `Enqueued ${scenario}` };
}

resolver.define('triggerChaos', async (req: { payload: { scenario: ChaosScenario } }) => {
  const config = await getConfig();
  if (config.workerConnected && config.workerBaseUrl && config.cloudId) {
    const res = await triggerWorkerChaos(req.payload.scenario, config.cloudId, config.workerBaseUrl);
    if (res.ok) {
      return { accepted: true, message: 'Worker chaos triggered; alert will arrive via webTrigger' };
    }
    const detail = await res.text();
    return { accepted: false, error: `Worker chaos failed: ${detail}` };
  }
  return startIncidentFromScenario(req.payload.scenario);
});

resolver.define('simulateIncident', async (req: { payload: { scenario: ChaosScenario } }) => {
  return startIncidentFromScenario(req.payload.scenario);
});

resolver.define('generateRiskForecast', async () => {
  const config = await getConfig();
  if (!config.setupComplete) {
    return { ok: false, error: 'Complete setup before generating a forecast.', risks: [] };
  }

  const history = await listIncidents();
  const services = [...new Set(history.map((i) => i.service))];
  const risks =
    services.length > 0
      ? services.slice(0, 5).map((service) => {
          const count = history.filter((h) => h.service === service).length;
          const escalated = history.some((h) => h.service === service && h.status === 'escalated');
          return {
            title: service,
            severity: (escalated ? 'high' : count > 1 ? 'medium' : 'low') as 'low' | 'medium' | 'high',
            reason: `${count} NightOps incident(s) on record${escalated ? '; recent escalation' : ''}.`,
          };
        })
      : [
          {
            title: 'No incident history yet',
            severity: 'low' as const,
            reason: 'Run a demo scenario after setup to build overnight risk context.',
          },
        ];

  const summary = `Tonight's risk: ${risks.length} item(s) from NightOps incident history.`;
  let confluencePageUrl: string | undefined;
  const pageUrl = await createForecastPage(config, summary, risks);
  if (pageUrl) confluencePageUrl = pageUrl;

  await appendAudit({ type: 'system', title: 'Risk forecast generated' });
  const payload = {
    ok: true,
    confluencePageUrl: confluencePageUrl ?? config.handoverParentUrl ?? '',
    summary,
    risks,
    generatedAt: new Date().toISOString(),
  };
  await kvs.set(KVS_LATEST_FORECAST, payload);
  return payload;
});

resolver.define('getLatestForecast', async () => {
  const stored = (await kvs.get(KVS_LATEST_FORECAST)) as Record<string, unknown> | undefined;
  if (!stored) {
    return { ok: false, summary: 'No forecast yet.', risks: [] };
  }
  return stored;
});

resolver.define('closeNightShiftHandover', async () => {
  const config = await getConfig();
  if (!config.setupComplete) {
    return {
      ok: false,
      error: 'Complete setup before publishing handover.',
      confluencePageUrl: '',
      incidentCount: 0,
      incidents: [],
    };
  }

  const incidents = await listIncidents();
  const overnight = incidents.filter((i) => i.status !== 'open');
  const handoverItems = overnight.map(mapHandoverIncident);

  let confluencePageUrl = config.handoverParentUrl ?? '';
  const pageUrl = await createHandoverPage(
    config,
    handoverItems.map((i) => ({
      title: i.title,
      service: i.service,
      jiraKey: i.jiraKey,
      level: i.level,
      outcome: i.outcome,
    })),
  );
  if (pageUrl) confluencePageUrl = pageUrl;

  await appendAudit({ type: 'handover', title: 'Night shift handover published' });
  const payload = {
    ok: true,
    confluencePageUrl,
    incidentCount: overnight.length,
    jiraFilterUrl: jiraFilterUrl(config),
    closedAt: new Date().toISOString(),
    incidents: handoverItems,
  };
  await kvs.set(KVS_LATEST_HANDOVER, payload);
  return payload;
});

resolver.define('getHandover', async (req: { payload?: { date?: string } }) => {
  const stored = (await kvs.get(KVS_LATEST_HANDOVER)) as Record<string, unknown> | undefined;
  if (!stored) {
    return { ok: false, confluencePageUrl: '', incidentCount: 0, incidents: [] };
  }
  const row = stored as { incidents?: unknown[] };
  if (!Array.isArray(row.incidents)) {
    row.incidents = [];
  }
  return stored;
});

resolver.define('listJiraProjects', async () => {
  try {
    const res = await api.asApp().requestJira(route`/rest/api/3/project/search?maxResults=50`, {
      headers: { Accept: 'application/json' },
    });
    const data = (await res.json()) as { values?: { key: string; name: string }[] };
    return {
      projects: (data.values ?? []).map((p) => ({ key: p.key, name: p.name })),
    };
  } catch {
    return { projects: [], error: 'jira_list_failed' };
  }
});

resolver.define('listConfluenceSpaces', async () => {
  try {
    const res = await api.asApp().requestConfluence(route`/wiki/api/v2/spaces?limit=50`, {
      headers: { Accept: 'application/json' },
    });
    const data = (await res.json()) as { results?: { key: string; name: string; id: string }[] };
    return {
      spaces: (data.results ?? []).map((s) => ({ key: s.key, name: s.name, id: s.id })),
    };
  } catch {
    return { spaces: [], error: 'confluence_list_failed' };
  }
});

resolver.define('getTimeline', async (req: { payload: { limit?: number } }) => {
  const events = await getTimeline(req.payload?.limit ?? 50);
  return { events };
});

resolver.define('getActiveIncidents', async () => {
  const incidents = await listIncidents();
  const active = incidents.filter((i) => !['resolved'].includes(i.status));
  return { incidents: active.map((i) => mapIncidentToApi(i)) };
});

function mapIncidentToApi(i: IncidentRecord) {
  enrichIncidentMeta(i);
  return {
    id: i.id,
    jiraKey: i.jiraKey,
    service: i.service,
    title: incidentTitle(i),
    status: i.status,
    severity: i.severity,
    wakeScore: i.wakeScore,
    wakeReason: i.wakeReason,
    remediationMode: i.remediationMode,
    createdAt: i.createdAt,
    level: i.investigation?.proposedLevel,
  };
}

/** Handover / macro: level + outcome for badges (auto vs approved vs escalated). */
function mapHandoverIncident(i: IncidentRecord) {
  enrichIncidentMeta(i);
  const level = i.investigation?.proposedLevel ?? 'L4';
  let outcome: 'auto_fixed' | 'approved' | 'escalated' | 'pending' | 'other' = 'other';
  if (i.status === 'escalated') outcome = 'escalated';
  else if (i.status === 'awaiting_approval') outcome = 'pending';
  else if (i.status === 'resolved' && level === 'L1') outcome = 'auto_fixed';
  else if (i.status === 'resolved' && level === 'L2') outcome = 'approved';
  else if (i.status === 'resolved') outcome = 'auto_fixed';

  return {
    id: i.id,
    jiraKey: i.jiraKey,
    service: i.service,
    title: incidentTitle(i),
    status: i.status,
    level,
    outcome,
    remediationMode: i.remediationMode,
  };
}

resolver.define('listApprovals', async () => {
  return { approvals: await listApprovals() };
});

resolver.define('approveRemediation', async (req: {
  payload: { approvalId: string; approved: boolean };
}) => {
  const approvals = await listApprovals();
  const idx = approvals.findIndex((a) => a.id === req.payload.approvalId);
  if (idx === -1) return { ok: false };
  const approval = approvals[idx];
  if (!req.payload.approved) {
    approvals.splice(idx, 1);
    await saveApprovals(approvals);
    return { ok: true, incidentId: approval.incidentId };
  }
  approvals.splice(idx, 1);
  await saveApprovals(approvals);
  const { enqueueIncidentJob } = await import('../queue/incidentQueue');
  const { remediateAfterApproval } = await import('../orchestrator/approveRemediation');
  await remediateAfterApproval(approval.incidentId);
  await enqueueIncidentJob({ job: 'VERIFY_INCIDENT', incidentId: approval.incidentId }, 2);
  return { ok: true, incidentId: approval.incidentId };
});

resolver.define('getIncidentForIssue', async (req: { payload: { issueKey: string } }) => {
  const mapKey = `${KVS_ISSUE_MAP_PREFIX}${req.payload.issueKey}`;
  const incidentId = (await kvs.get(mapKey)) as string | undefined;
  if (!incidentId) {
    const incidents = await listIncidents();
    const match = incidents.find((i) => i.jiraKey === req.payload.issueKey);
    if (!match) return {};
    return await formatIssuePanel(match);
  }
  const incident = await getIncident(incidentId);
  if (!incident) return {};
  return await formatIssuePanel(incident);
});

resolver.define('refreshInvestigationForIssue', async (req: { payload: { issueKey: string } }) => {
  const mapKey = `${KVS_ISSUE_MAP_PREFIX}${req.payload.issueKey}`;
  let incidentId = (await kvs.get(mapKey)) as string | undefined;
  if (!incidentId) {
    const incidents = await listIncidents();
    incidentId = incidents.find((i) => i.jiraKey === req.payload.issueKey)?.id;
  }
  if (!incidentId) return {};
  const incident = await getIncident(incidentId);
  if (!incident) return {};
  const config = await getConfig();
  let investigation = await runInvestigation(incident.alert, config);
  const { enrichOwnerFromTeamworkGraph } = await import('../services/teamworkGraph');
  investigation = await enrichOwnerFromTeamworkGraph(investigation, incident.service);
  incident.investigation = investigation;
  const { saveIncident } = await import('../storage/store');
  await saveIncident(incident);
  await appendAudit({
    type: 'investigate',
    title: 'Investigation refreshed (incl. Teamwork Graph)',
    incidentId: incident.id,
  });
  return await formatIssuePanel(incident);
});

async function formatIssuePanel(incident: IncidentRecord) {
  enrichIncidentMeta(incident);
  const allEvents = await getTimeline(100);
  const events = allEvents.filter((e) => e.incidentId === incident.id);
  return {
    incidentId: incident.id,
    status: incident.status,
    investigation: incident.investigation,
    remediationMode: incident.remediationMode,
    events,
  };
}

/** Dev helper: expose webTrigger URL for README testing */
resolver.define('getWebTriggerUrl', async () => {
  return { url: await webTrigger.getUrl('nightops-alert-ingest') };
});

export const handler = resolver.getDefinitions();