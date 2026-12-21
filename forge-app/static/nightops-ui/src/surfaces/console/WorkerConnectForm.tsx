import { useState } from 'react';
import Button from '@atlaskit/button/new';
import SectionMessage from '@atlaskit/section-message';
import Textfield from '@atlaskit/textfield';
import { call } from '../../api/client';
import type { ChaosHint } from '../../api/types';
import { useAction } from '../../hooks/useAction';

export function WorkerConnectForm({
  onConnected,
  onSkip,
  skipLabel = 'Skip: use simulated mode',
  initialUrl,
}: {
  onConnected: (hints: ChaosHint[]) => void;
  onSkip?: () => void;
  skipLabel?: string;
  initialUrl?: string;
}) {
  const [url, setUrl] = useState(initialUrl ?? '');
  const [failure, setFailure] = useState<string>();
  const [connectedCloudId, setConnectedCloudId] = useState<string>();
  const connect = useAction(async () => {
    setFailure(undefined);
    setConnectedCloudId(undefined);
    const res = await call('connectDemoWorker', { workerBaseUrl: url.trim() });
    if (!res.ok || !res.workerConnected) {
      setFailure(res.error || "Couldn't reach the Demo Worker. Check the URL or continue in simulated mode.");
      return;
    }
    if (res.cloudId) setConnectedCloudId(res.cloudId);
    onConnected(res.chaosHints ?? []);
  });
  const message = failure ?? connect.error;

  return (
    <div className="no-stack">
      <div className="no-field">
        <label htmlFor="worker-url">Demo Worker URL</label>
        <Textfield
          id="worker-url"
          value={url}
          onChange={(e) => setUrl((e.target as HTMLInputElement).value)}
          placeholder="https://your-worker.workers.dev"
        />
        <span className="no-subtlest">
          The Worker hosts fake services NightOps can break and fix for real. Without it, incidents are simulated.
        </span>
      </div>
      {connectedCloudId && (
        <SectionMessage appearance="success" title="Worker connected">
          Site cloud ID (for CLI smoke tests): <code>{connectedCloudId}</code>
        </SectionMessage>
      )}
      {message && (
        <SectionMessage appearance="error" title="Worker not connected">
          {message}
        </SectionMessage>
      )}
      <div className="no-row">
        <Button appearance="primary" isLoading={connect.pending} isDisabled={!url.trim()} onClick={() => void connect.run()}>
          Connect Worker
        </Button>
        {onSkip && (
          <Button appearance="subtle" onClick={onSkip} isDisabled={connect.pending}>
            {skipLabel}
          </Button>
        )}
      </div>
    </div>
  );
}
