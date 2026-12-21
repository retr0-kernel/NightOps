import api from '@forge/api';
import type { InvestigationResult } from '../types';

const RELATED_ISSUES_QUERY = `
query NightOpsRelatedIssues($first: Int!) {
  jiraWorkItems(first: $first) {
    edges {
      node {
        id
        summary
        assignee {
          displayName
          accountId
        }
      }
    }
  }
}
`;

type GraphResult = { data?: Record<string, unknown>; errors?: unknown[] };

async function requestGraph(query: string, variables?: Record<string, unknown>): Promise<GraphResult | null> {
  const forgeApi = api as unknown as {
    asUser: () => { requestTeamworkGraph?: (q: string, v?: Record<string, unknown>) => Promise<GraphResult> };
    asApp: () => { requestTeamworkGraph?: (q: string, v?: Record<string, unknown>) => Promise<GraphResult> };
  };

  try {
    if (forgeApi.asUser().requestTeamworkGraph) {
      return await forgeApi.asUser().requestTeamworkGraph!(query, variables);
    }
  } catch {
    /* fall through */
  }
  try {
    if (forgeApi.asApp().requestTeamworkGraph) {
      return await forgeApi.asApp().requestTeamworkGraph!(query, variables);
    }
  } catch {
    return null;
  }
  return null;
}

/** Enrich investigation owner from Teamwork Graph when scopes are granted (best-effort). */
export async function enrichOwnerFromTeamworkGraph(
  investigation: InvestigationResult,
  service: string,
): Promise<InvestigationResult> {
  const result = await requestGraph(RELATED_ISSUES_QUERY, { first: 10 });
  if (!result?.data) return investigation;

  const edges = (result.data as { jiraWorkItems?: { edges?: unknown[] } }).jiraWorkItems?.edges;
  if (!Array.isArray(edges)) return investigation;

  for (const edge of edges) {
    const node = (edge as { node?: { summary?: string; assignee?: { displayName?: string; accountId?: string } } })
      .node;
    if (!node?.summary?.toLowerCase().includes(service.toLowerCase())) continue;
    if (node.assignee?.displayName) {
      return {
        ...investigation,
        owner: {
          displayName: node.assignee.displayName,
          accountId: node.assignee.accountId,
        },
        reasoning: [
          ...investigation.reasoning,
          `Teamwork Graph: assignee on related work item "${node.summary}".`,
        ],
      };
    }
  }

  return investigation;
}