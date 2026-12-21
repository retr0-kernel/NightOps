import api, { route } from '@forge/api';
import type { IncidentRecord, InvestigationResult, NightOpsConfig } from '../types';

function adfParagraph(text: string): object {
  return {
    type: 'doc',
    version: 1,
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
  };
}

async function pickIssueTypeName(projectKey: string): Promise<string> {
  const res = await api.asApp().requestJira(route`/rest/api/3/project/${projectKey}`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) return 'Task';
  const project = (await res.json()) as {
    issueTypes?: { name: string; subtask?: boolean }[];
  };
  const types = project.issueTypes?.filter((t) => !t.subtask) ?? [];
  const preferred = ['Task', 'Bug', 'Incident', 'Story'];
  for (const name of preferred) {
    if (types.some((t) => t.name === name)) return name;
  }
  return types[0]?.name ?? 'Task';
}

export async function createNightOpsIssue(
  config: NightOpsConfig,
  incident: IncidentRecord,
  investigation: InvestigationResult,
): Promise<{ key: string; id: string } | null> {
  const projectKey = config.projectKey?.trim();
  if (!projectKey) return null;

  const issuetype = await pickIssueTypeName(projectKey);
  const summary = `[NightOps] ${incident.alert.summary}`.slice(0, 240);
  const lines = [
    `Service: ${incident.service}`,
    `Root cause: ${investigation.rootCause}`,
    `Proposed level: ${investigation.proposedLevel}`,
    `Confidence: ${Math.round(investigation.confidence * 100)}%`,
    '',
    ...investigation.reasoning,
  ];
  if (investigation.runbookUrl) {
    lines.push('', `Runbook: ${investigation.runbookUrl}`);
  }

  const res = await api.asApp().requestJira(route`/rest/api/3/issue`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: {
        project: { key: projectKey },
        summary,
        issuetype: { name: issuetype },
        description: adfParagraph(lines.join('\n')),
        labels: ['nightops-incident'],
      },
    }),
  });

  if (!res.ok) return null;
  const created = (await res.json()) as { key: string; id: string };
  return created;
}

export async function commentOnIssue(issueKey: string, body: string): Promise<void> {
  await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: adfParagraph(body) }),
  });
}

export function jiraBrowseUrl(config: NightOpsConfig, issueKey: string): string | undefined {
  const base = config.siteUrl?.replace(/\/$/, '');
  if (!base) return undefined;
  return `${base}/browse/${issueKey}`;
}

export function jiraFilterUrl(config: NightOpsConfig): string | undefined {
  const base = config.siteUrl?.replace(/\/$/, '');
  if (!base) return undefined;
  const jql = encodeURIComponent('labels = nightops-incident ORDER BY created DESC');
  return `${base}/issues/?jql=${jql}`;
}

export async function searchPastNightOpsIncidents(
  config: NightOpsConfig,
  service: string,
  limit = 3,
): Promise<{ key: string; summary: string; url?: string }[]> {
  const projectKey = config.projectKey?.trim();
  if (!projectKey) return [];

  const jql = `project = ${projectKey} AND labels = nightops-incident AND text ~ "${service.replace(/"/g, '')}" ORDER BY created DESC`;
  const res = await api.asApp().requestJira(route`/rest/api/3/search`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jql,
      maxResults: limit,
      fields: ['summary'],
    }),
  });
  if (!res.ok) return [];

  const data = (await res.json()) as {
    issues?: { key: string; fields?: { summary?: string } }[];
  };
  const base = config.siteUrl?.replace(/\/$/, '');
  return (data.issues ?? []).map((i) => ({
    key: i.key,
    summary: i.fields?.summary ?? i.key,
    url: base ? `${base}/browse/${i.key}` : undefined,
  }));
}