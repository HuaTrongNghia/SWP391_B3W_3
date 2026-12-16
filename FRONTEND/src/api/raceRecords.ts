import { RACE_FLOW_V2 } from '../features/tournament-registration/tournamentApi';
import type { RaceEntry, RaceTournament } from '../features/tournament-registration/types';
import { criteriaText, fmtDate } from '../features/tournament-registration/logic';
import { USE_BACKEND } from './beClient';
import { http } from './http';
import type { RaceProposal, Tournament } from './trainerApi/types';

const list = async <T,>(url: string, params?: Record<string, unknown>) => (await http.get<T[]>(url, { params })).data;
const useEntries = !USE_BACKEND && RACE_FLOW_V2;
const stamp = (iso: string) => (iso ? `${fmtDate(iso).slice(0, 5)} ${iso.slice(11, 16)}` : '—');

const entryToProposal = (e: RaceEntry): RaceProposal => ({
  id: e.id, horseId: e.horseId, horseName: e.horseName, owner: e.owner, tournamentId: e.tournamentId, status: e.status,
  createdAt: fmtDate(e.createdAt), createdBy: e.owner, examDeadline: e.status === 'WAITING_VET_EXAM' ? e.stageDeadline : null,
  history: e.history.map((h) => ({ ...h, at: stamp(h.at) })),
  vetResult: e.vetResult ? { ...e.vetResult, at: stamp(e.vetResult.at) } : null,
  ownerResponse: null,
  result: e.result ? { rank: e.result.rank, time: e.result.finishTime } : null,
});

const toTournament = (t: RaceTournament): Tournament => ({
  id: t.id, name: t.name, organizer: t.organizer, date: fmtDate(t.raceDate), venue: t.location, distance: `${t.distanceM} m`,
  deadline: fmtDate(t.registrationDeadline), conditions: criteriaText(t), source: 'Quản lý CLB nhập', finished: t.status === 'FINISHED',
});

export const getRaceProposals = async (params?: { horseId: string }): Promise<RaceProposal[]> => {
  const proposals = await list<RaceProposal>('/raceProposals', params);
  if (!useEntries) return proposals;
  const entries = await list<RaceEntry>('/raceEntries', params);
  return [...entries.map(entryToProposal), ...proposals.filter((p) => p.status === 'RESULT_RECORDED')];
};

export const getRaceTournaments = async (): Promise<Tournament[]> => {
  const tournaments = await list<Tournament>('/tournaments');
  if (!useEntries) return tournaments;
  const published = (await list<RaceTournament>('/raceTournaments')).filter((t) => t.status !== 'DRAFT');
  return [...published.map(toTournament), ...tournaments.filter((t) => t.finished)];
};
