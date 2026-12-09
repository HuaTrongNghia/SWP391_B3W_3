import { tasksApi } from './tasksApi';
import { sessionsApi } from './sessionsApi';
import { reportsApi } from './reportsApi';
import { USE_BACKEND } from '../beClient';
import { groomSupplyBe } from '../beActions';

export * from './types';
export { completeWindow, isFutureDay, lateBy, taskTarget } from './tasksApi';
export { sessionStartWindow, vnClock } from './sessionsApi';
export { CANCELLABLE, type IncidentRouting } from './reportsApi';

const base = { ...tasksApi, ...sessionsApi, ...reportsApi };
export const groomApi: typeof base = USE_BACKEND ? { ...base, ...groomSupplyBe } : base;
