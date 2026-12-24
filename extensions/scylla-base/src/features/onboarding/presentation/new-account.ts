import { getQueryClient } from '@scylla/core-sdk';
import { onboardingQueries } from './onboarding.queries.ts';

/** True for a person who did not do the welcome. False when the status does not load. */
export const waitsForWelcome = async (userId: string): Promise<boolean> => {
  try {
    const status = await getQueryClient().ensureQueryData(onboardingQueries.status(userId));
    return status.kind === 'not-started';
  } catch {
    return false;
  }
};
