import type { ChaosScenario } from '../types';

export const CHAOS_HINTS: { label: string; scenario: ChaosScenario }[] = [
  { label: 'Crash payment-worker', scenario: 'worker-down' },
  { label: 'Bad deploy checkout-api', scenario: 'bad-deploy' },
  { label: 'Unknown issue', scenario: 'unknown' },
];