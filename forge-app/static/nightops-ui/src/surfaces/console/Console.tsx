import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import Button from '@atlaskit/button/new';
import { useFlags } from '@atlaskit/flag';
import Modal, { ModalBody, ModalHeader, ModalTitle, ModalTransition } from '@atlaskit/modal-dialog';
import SectionMessage from '@atlaskit/section-message';
import { call, errorMessage } from '../../api/client';
import { openExternal } from '../../api/context';
import type { ActiveIncidentRow, AuditEvent, ChaosHint, PendingApproval, SetupStatus } from '../../api/types';
import { ErrorState, Loading } from '../../components/common';
import { GlitchTitle, PageTransition, StatusBar, SwapText } from '../../components/fx';
import { isPlaceholderUrl } from '../../components/SafeLink';
import { useAction } from '../../hooks/useAction';
import { usePolling } from '../../hooks/usePolling';
import { ApprovalsPanel, DemoControls, ForecastCard, HandoverCard, IncidentsPanel, TimelinePanel } from './panels';
import SetupWizard from './SetupWizard';
import { WorkerConnectForm } from './WorkerConnectForm';

const LIVE_INTERVAL_MS = 3000;
const SETUP_INTERVAL_MS = 10000;

interface LiveData {
  incidents?: ActiveIncidentRow[];
  events?: AuditEvent[];
  approvals?: PendingApproval[];
  errors: { incidents?: unknown; events?: unknown; approvals?: unknown };
}

async function fetchLive(prev?: LiveData): Promise<LiveData> {
  const [inc, tl, apr] = await Promise.allSettled([
    call('getActiveIncidents', {}),
    call('getTimeline', { limit: 30 }),
    call('listApprovals', {}),
  ]);
  return {
    incidents: inc.status === 'fulfilled' ? inc.value.incidents ?? [] : prev?.incidents,
    events: tl.status === 'fulfilled' ? tl.value.events ?? [] : prev?.events,
    approvals: apr.status === 'fulfilled' ? apr.value.approvals ?? [] : prev?.approvals,
    errors: {
      incidents: inc.status === 'rejected' ? inc.reason : undefined,
      events: tl.status === 'rejected' ? tl.reason : undefined,
      approvals: apr.status === 'rejected' ? apr.reason : undefined,
    },
  };
}

function MainConsole({
  status,
  hints,
  onHints,
  refreshSetup,
}: {
  status: SetupStatus;
  hints?: ChaosHint[];
  onHints: (h: ChaosHint[]) => void;
  refreshSetup: () => void;
}) {
  const { showFlag } = useFlags();
  const [connectOpen, setConnectOpen] = useState(false);

  const lastLive = useRef<LiveData>();
  const live = usePolling(
    async () => {
      const next = await fetchLive(lastLive.current);
      lastLive.current = next;
      return next;
    },
    { intervalMs: LIVE_INTERVAL_MS },
  );
  const forecast = usePolling(() => call('getLatestForecast', {}), { poll: false });
  const handover = usePolling(() => call('getHandover', {}), { poll: false });

  const refreshLive = live.refresh;

  const generate = useAction(async () => {
    const res = await call('generateRiskForecast', {});
    forecast.setData(res);
    showFlag({ title: "Tonight's forecast is ready", description: res.summary, appearance: 'success', isAutoDismiss: true });
    void refreshLive();
  });

  const close = useAction(async () => {
    const res = await call('closeNightShiftHandover', {});
    await handover.refresh();
    void refreshLive();
    const actions = [
      ...(res.confluencePageUrl && !isPlaceholderUrl(res.confluencePageUrl)
        ? [{ content: 'Open in Confluence', onClick: () => void openExternal(res.confluencePageUrl!) }]
        : []),
      ...(res.jiraFilterUrl && !isPlaceholderUrl(res.jiraFilterUrl)
        ? [{ content: 'Jira filter', onClick: () => void openExternal(res.jiraFilterUrl!) }]
        : []),
    ];
    showFlag({
      title: 'Night shift closed',
      description: `Handover published${res.incidentCount !== undefined ? ` with ${res.incidentCount} incident(s)` : ''}.`,
      appearance: 'success',
      actions,
    });
  });

  const live$ = live.data;
  const liveError = live.error;

  return (
    <div className="no-root no-stack">
      <motion.header
        className="no-hud"
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      >
        <span className="no-aurora a" aria-hidden />
        <span className="no-aurora b" aria-hidden />
        <div className="no-stack tight" style={{ gap: 6, position: 'relative' }}>
          <div className="no-row" style={{ gap: 12 }}>
            <GlitchTitle text="🌙 Night Console" />
            {status.workerConnected ? (
              <span className="no-chip">
                <span className="no-live-dot" aria-hidden /> Live Worker
              </span>
            ) : (
              <span className="no-chip sim">
                <span className="no-live-dot sim" aria-hidden /> Simulated
              </span>
            )}
          </div>
          <StatusBar
            items={[
              ...(status.projectKey ? [{ label: 'JIRA', value: status.projectKey }] : []),
              ...(status.confluenceSpaceKey ? [{ label: 'CONFLUENCE', value: status.confluenceSpaceKey }] : []),
              {
                label: 'ACTIVE',
                value: <SwapText value={live$?.incidents?.filter((i) => i.status !== 'resolved' && i.status !== 'escalated').length ?? '—'} />,
              },
              { label: 'APPROVALS', value: <SwapText value={live$?.approvals?.length ?? '—'} /> },
            ]}
          />
        </div>
        <div className="no-row" style={{ position: 'relative' }}>
          {!status.workerConnected && (
            <Button appearance="subtle" onClick={() => setConnectOpen(true)}>
              Connect Worker
            </Button>
          )}
          <Button isLoading={generate.pending} onClick={() => void generate.run()}>
            Generate tonight's forecast
          </Button>
          <Button appearance="primary" isLoading={close.pending} onClick={() => void close.run()}>
            Close night shift → handover
          </Button>
        </div>
      </motion.header>

      {generate.error && (
        <SectionMessage appearance="error" title="Couldn't generate the forecast">
          {generate.error}
        </SectionMessage>
      )}
      {close.error && (
        <SectionMessage appearance="error" title="Couldn't close the night shift">
          {close.error}
        </SectionMessage>
      )}
      {liveError !== undefined && !live$ && (
        <ErrorState error={liveError} title="Couldn't load live data" onRetry={() => void refreshLive()} />
      )}

      <div className="no-grid">
        <DemoControls workerConnected={status.workerConnected} hints={hints} onFired={() => void refreshLive()} />
        <ForecastCard
          forecast={forecast.data}
          loading={forecast.loading}
          error={forecast.error}
          onRetry={() => void forecast.refresh()}
        />
      </div>

      {live$?.errors.approvals !== undefined && !live$.approvals ? (
        <ErrorState error={live$.errors.approvals} title="Couldn't load approvals" />
      ) : (
        <AnimatePresence>
          {(live$?.approvals?.length ?? 0) > 0 && (
            <ApprovalsPanel key="approvals" approvals={live$!.approvals!} onChanged={() => void refreshLive()} />
          )}
        </AnimatePresence>
      )}

      <div className="no-grid">
        <IncidentsPanel incidents={live$?.incidents} error={live$?.errors.incidents ?? (live$ ? undefined : liveError)} />
        <TimelinePanel events={live$?.events} error={live$?.errors.events ?? (live$ ? undefined : liveError)} />
      </div>

      <HandoverCard
        handover={handover.data}
        loading={handover.loading}
        error={handover.error}
        onRetry={() => void handover.refresh()}
      />

      <ModalTransition>
        {connectOpen && (
          <Modal onClose={() => setConnectOpen(false)}>
            <ModalHeader>
              <ModalTitle>Connect the Demo Worker</ModalTitle>
            </ModalHeader>
            <ModalBody>
              <div style={{ paddingBottom: 16 }}>
                <WorkerConnectForm
                  initialUrl={status.workerBaseUrl ?? status.suggestedWorkerBaseUrl}
                  onConnected={(h) => {
                    onHints(h);
                    setConnectOpen(false);
                    showFlag({ title: 'Demo Worker connected', appearance: 'success', isAutoDismiss: true });
                    refreshSetup();
                  }}
                  onSkip={() => setConnectOpen(false)}
                  skipLabel="Cancel"
                />
              </div>
            </ModalBody>
          </Modal>
        )}
      </ModalTransition>
    </div>
  );
}

export default function Console() {
  const setup = usePolling(() => call('getSetupStatus', {}), { intervalMs: SETUP_INTERVAL_MS });
  const [wizardOpen, setWizardOpen] = useState<boolean>();
  const [hints, setHints] = useState<ChaosHint[]>();
  const { showFlag } = useFlags();
  const refreshSetup = useCallback(() => void setup.refresh(), [setup.refresh]);

  useEffect(() => {
    if (setup.data?.chaosHints?.length) setHints(setup.data.chaosHints);
  }, [setup.data?.chaosHints]);

  if (!setup.data) {
    if (setup.error)
      return (
        <div className="no-root">
          <ErrorState error={setup.error} title="Couldn't load NightOps setup" onRetry={refreshSetup} />
        </div>
      );
    return <Loading label="Checking NightOps setup…" />;
  }

  const status = setup.data;
  const showWizard = wizardOpen ?? !status.setupComplete;

  const wizard = showWizard || !status.setupComplete;
  return (
    <PageTransition id={wizard ? 'wizard' : 'console'}>
      {wizard ? (
        <SetupWizard
          suggestedWorkerBaseUrl={status.suggestedWorkerBaseUrl}
          workerInitialUrl={status.workerBaseUrl ?? status.suggestedWorkerBaseUrl}
          onSetupSaved={() => {
            setWizardOpen(true);
            refreshSetup();
          }}
          onDone={(h) => {
            if (h) {
              setHints(h);
              showFlag({ title: 'Demo Worker connected', appearance: 'success', isAutoDismiss: true });
            }
            setWizardOpen(false);
            refreshSetup();
          }}
        />
      ) : (
        <>
          {setup.error !== undefined && (
            <div className="no-root" style={{ paddingBottom: 0 }}>
              <SectionMessage appearance="warning">{`Setup status is stale: ${errorMessage(setup.error)}`}</SectionMessage>
            </div>
          )}
          <MainConsole status={status} hints={hints} onHints={setHints} refreshSetup={refreshSetup} />
        </>
      )}
    </PageTransition>
  );
}
