import {
  sampleReport,
  simulateNextReport,
  type Changes,
  type CreditReport,
  type SampleId,
} from '@scorepath/engine';

/**
 * The only place the app gets credit reports from. A licensed bureau partner would be a second
 * implementation of this interface, with no change to the rest of the API.
 */
export interface BureauProvider {
  fetchReport(sampleId: SampleId, today: string): Promise<CreditReport>;
  fetchNextReport(
    previous: CreditReport,
    completed: Changes,
    seed: string,
  ): Promise<{ report: CreditReport; effective: Changes }>;
}

export const syntheticBureau: BureauProvider = {
  fetchReport: async (sampleId, today) => sampleReport(sampleId, today),
  fetchNextReport: async (previous, completed, seed) =>
    simulateNextReport(previous, completed, seed),
};
