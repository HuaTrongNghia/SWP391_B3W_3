import type { Actor } from '../managerApi';
import { getRaceProposals, getRaceTournaments } from '../raceRecords';
import { be, beData, USE_BACKEND } from '../beClient';
import type { Horse, RaceProposal, TrainingPlan, TrainingSession, Vaccination } from '../trainerApi';
import { isOpenProtocol, type Protocol, type VetCase } from '../vetApi';
import { invoiceDue, isPaid } from './labels';
import { get, myHorse, myHorses } from './shared';
import type { OwnerInvoice, RaceResult } from './types';

const OWNER_TURN: RaceProposal['status'][] = ['WAITING_OWNER', 'OWNER_REVIEW', 'WAITING_PAYMENT'];

const results = (h: Horse) => h.raceResults ?? [];

export const raceStats = (rs: RaceResult[]) => ({
  starts: rs.length,
  wins: rs.filter((r) => r.rank === 1).length,
  top3: rs.filter((r) => r.rank <= 3).length,
  best: rs.length ? Math.min(...rs.map((r) => r.rank)) : null,
});

export const herdApi = {
  async getMyHorses(actor: Actor) {
    const [listed, plans, protocols, proposals, invoices, owned] = await Promise.all([
      myHorses(actor), get<TrainingPlan[]>('/trainingPlans'), get<Protocol[]>('/protocols'), getRaceProposals(), get<OwnerInvoice[]>('/invoices'),
      USE_BACKEND ? beData<{ horseId: number }[]>(be.get('/owner/training/my-horses')).catch(() => null) : Promise.resolve(null),
    ]);
    const allowed = owned?.length ? new Set(owned.map((h) => String(h.horseId))) : null;
    const filtered = allowed ? listed.filter((h) => allowed.has(h.id)) : listed;
    const horses = filtered.length ? filtered : listed;
    const mine = invoices.filter((i) => i.owner === actor.name);
    return {
      horses: horses.map((h) => ({
        horse: h,
        plan: plans.find((p) => p.horseId === h.id && (p.status === 'ACTIVE' || p.status === 'PLANNED')) ?? plans.find((p) => p.horseId === h.id && p.status === 'PAUSED') ?? null,
        protocol: protocols.find((p) => p.horseId === h.id && p.state !== 'SUPERSEDED' && isOpenProtocol(p)) ?? null,
        stats: raceStats(results(h)),
      })),
      racesToAct: proposals.filter((p) => p.owner === actor.name && OWNER_TURN.includes(p.status)),
      openInvoices: mine.filter((i) => !isPaid(i)).map((i) => ({ invoice: i, due: invoiceDue(i) })),
    };
  },

  async getMyHorse(id: string, actor: Actor) {
    const horse = await myHorse(id, actor);
    const [plans, sessions, protocols, cases, vaccinations, proposals, tournaments, invoices] = await Promise.all([
      get<TrainingPlan[]>('/trainingPlans', { horseId: id }), get<TrainingSession[]>('/trainingSessions', { horseId: id }),
      get<Protocol[]>('/protocols', { horseId: id }), get<VetCase[]>('/vetCases', { horseId: id }),
      get<Vaccination[]>('/vaccinations', { horseId: id }), getRaceProposals({ horseId: id }),
      getRaceTournaments(), get<OwnerInvoice[]>('/invoices', { horseId: id }),
    ]);
    const rs = results(horse).slice().sort((a, b) => b.date.split('/').reverse().join('').localeCompare(a.date.split('/').reverse().join('')));
    const billed = invoices.filter((i) => i.owner === actor.name).flatMap((i) => i.lines.filter((l) => l.kind === 'MED').map((l) => ({ ...l, invoiceId: i.id, paid: isPaid(i) })));
    const shown = protocols.filter((p) => p.state !== 'SUPERSEDED');
    const medicalHistory = horse.medicalHistory.length ? horse.medicalHistory : [
      ...cases.filter((c) => c.exam).map((c) => ({ date: c.at, title: `${c.type}: ${c.exam?.diagnosis ?? c.note}`, tone: 'warning' as const })),
      ...shown.map((p) => ({ date: p.createdAt, title: `Phác đồ ${p.id}: ${p.diagnosis}${p.outcome ? ` — ${p.outcome}` : ''}`, tone: (p.state === 'COMPLETED' ? 'success' : 'warning') as 'success' | 'warning' })),
    ];
    return {
      horse: { ...horse, medicalHistory },
      plan: plans.find((p) => p.status === 'ACTIVE' || p.status === 'PLANNED' || p.status === 'PAUSED') ?? plans.find((p) => p.status === 'COMPLETED') ?? plans[0] ?? null,
      sessions: sessions.slice().sort((a, b) => b.date.split('/').reverse().join('').localeCompare(a.date.split('/').reverse().join(''))),
      protocols: shown,
      cases: cases.slice().sort((a, b) => b.id.localeCompare(a.id)),
      vaccinations,
      proposals: proposals.map((p) => ({ proposal: p, tournament: tournaments.find((t) => t.id === p.tournamentId) })),
      results: rs,
      stats: raceStats(rs),
      medicalCost: { billed, estimate: shown.filter(isOpenProtocol).map((p) => ({ id: p.id, diagnosis: p.diagnosis, cost: p.cost })) },
    };
  },
};
