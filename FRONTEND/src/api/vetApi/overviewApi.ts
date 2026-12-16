import type { Vaccination } from '../trainerApi';
import type { VetCase, Protocol, FeedRequest, VetHorse } from './types';
import { get } from './shared';
import { getRaceProposals } from '../raceRecords';

export const overviewApi = {
  async getOverview() {
    const [horses, cases, protocols, vaccinations, proposals, feedRequests] = await Promise.all([
      get<VetHorse[]>('/horses'), get<VetCase[]>('/vetCases'), get<Protocol[]>('/protocols'), get<Vaccination[]>('/vaccinations'),
      getRaceProposals(), get<FeedRequest[]>('/feedRequests'),
    ]);
    return { horses, cases, protocols, vaccinations, proposals, feedRequests };
  },

};
