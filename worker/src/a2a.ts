/** Minimal A2A 1.0 JSON-RPC responses for Jira assignable-agent demos. */

export type JsonRpcRequest = {
  jsonrpc?: string;
  method?: string;
  id?: number | string | null;
  params?: Record<string, unknown>;
};

const DEFAULT_REPLY =
  'NightOps field agent (Cloudflare Worker). Assign a Jira issue with label nightops-incident, ' +
  'or run chaos from Night Ops Console — investigation uses the same Forge pipeline as the Rovo agent.';

function completedTask(taskId: string) {
  return {
    id: taskId,
    contextId: taskId,
    status: {
      state: 'completed',
      message: {
        role: 'agent',
        parts: [{ kind: 'text', text: DEFAULT_REPLY }],
      },
    },
  };
}

function taskIdFromParams(params: Record<string, unknown> | undefined): string {
  if (params?.id && typeof params.id === 'string') return params.id;
  const message = params?.message as { taskId?: string } | undefined;
  if (message?.taskId) return message.taskId;
  return `nightops-${Date.now()}`;
}

/** @returns JSON-RPC body (always HTTP 200 from handler unless parse error). */
export function buildA2aJsonRpcResponse(body: JsonRpcRequest): Record<string, unknown> {
  const id = body.id ?? null;
  const method = body.method ?? '';

  const isSend =
    method === 'message/send' || method === 'SendMessage' || method === 'sendMessage';
  const isGet = method === 'tasks/get' || method === 'GetTask' || method === 'getTask';
  const isCancel = method === 'tasks/cancel' || method === 'CancelTask';

  if (isSend) {
    const taskId = taskIdFromParams(body.params);
    return { jsonrpc: '2.0', id, result: { task: completedTask(taskId) } };
  }
  if (isGet || isCancel) {
    const taskId = taskIdFromParams(body.params);
    return { jsonrpc: '2.0', id, result: completedTask(taskId) };
  }
  if (method === 'nightops/runScenario') {
    const scenario = (body.params?.scenario as string) ?? 'worker-down';
    return {
      jsonrpc: '2.0',
      id,
      result: {
        accepted: true,
        scenario,
        message: 'Use NightOps Console chaos or webTrigger ingest for full pipeline.',
      },
    };
  }
  return {
    jsonrpc: '2.0',
    error: { code: -32601, message: `Method not found: ${method}` },
    id,
  };
}