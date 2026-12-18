export type HealthStatus = 'HEALTHY' | 'WATCH' | 'INJURED' | 'QUARANTINE';
export interface Injury { id?: string; part: string; severity: string; date: string; vet: string; note: string; x: number; y: number; caseId?: string }
export interface Horse {
  id: string; name: string; breed: string; sex: '♂' | '♀'; age: number; owner: string; stall: string;
  trainerId: string; trainerName?: string | null; groomNames?: string[] | null;
  health: HealthStatus; trainingLocked: boolean; form: 'GOOD' | null; pendingCase: string | null;
  lock: { by: string; at: string; reason: string; review: string } | null;
  injuries: Injury[];
  medicalHistory: { date: string; title: string; tone: 'danger' | 'warning' | 'success' }[];
  raceResults?: { date: string; race: string; distance: string; rank: number; field: number; time: string; prize?: number }[];
  weightKg?: number | null; heightCm?: number | null;
  color?: string | null; photoUrl?: string | null; photoInitial?: string | null;
}

export type Intensity = 'Nhẹ' | 'Vừa' | 'Cao';
export type TrackType = 'SYNTHETIC' | 'DIRT' | 'TURF';
export interface StaffGuide { summary: string; steps: string[] }
export interface PlanPhase { no: number; name?: string; intensity: Intensity; trackType?: TrackType | null; targetSpeedKmh?: number; distanceM?: number; hrMin?: number; hrLimit: number; estimated?: boolean }
export type PlanStatus = 'PLANNED' | 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'REPLACED' | 'CANCELLED';
export interface TrainingPlan {
  id: string; horseId: string; horseName: string;
  name: string;
  type: string; goal: string; phases: PlanPhase[];
  currentPhase: number; week: number; status: PlanStatus; startDate: string; startTime?: string; endDate?: string; endTime?: string; createdBy: string; pausedReason?: string;
  staffGuide?: StaffGuide | null;
  trackType?: TrackType | null; canAdjust?: boolean; canCancel?: boolean; canForceCancel?: boolean;
}

export type SessionStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'PAUSED_PENDING_TRAINER' | 'RESUMED' | 'STOPPED' | 'COMPLETED';
export type MonitoringStatus = 'NO_READINGS' | 'NORMAL' | 'EXCEEDED' | 'RECOVERED';
export interface Segment { segmentNo: number; fromM: number; toM: number; recorded: boolean; label?: string | null; stageNo?: number | null; subsegmentNo?: number | null }
export interface Adjustment { intensity?: Intensity; distanceM?: number; targetSpeedKmh?: number; hrMin?: number; hrLimit?: number }
export interface Reading { t: string; hr: number; speed: number; at?: number; readingId?: number; segmentNo?: number; segmentLabel?: string | null; segmentStartM?: number; segmentEndM?: number; exceeded?: boolean; alertReasons?: string[] | null; hrMin?: number | null; hrMax?: number | null; simulated?: boolean; recovery?: boolean; distanceM?: number }
export type AlertStatus = 'UNSEEN' | 'ACKNOWLEDGED' | 'RESOLVED';
export interface TrainingAlert { id: string; count: number; hr: number; speed: number; at: string; status: AlertStatus }
export interface SimSummary { avgHeartRate: number; maxHeartRate: number; avgSpeed: number; maxSpeed: number; alertCount: number; recoveryDurationSeconds: number | null; adjustmentCount: number; simulated: boolean }
export interface TrainingSession {
  id: string; horseId: string; horseName: string; planId: string; phaseNo: number; label: string;
  date: string; time: string; groom: string; track: string; status: SessionStatus; confirmed?: boolean; cancelled?: boolean;
  trainerName?: string; planType?: string | null; trackType?: TrackType | null; staffGuide?: StaffGuide | null; canForceClose?: boolean;
  thresholds: { hr: number; hrMin?: number | null; speed: number };
  readings: Reading[]; recovery?: Reading[];
  pausedAt?: string; pausedReason?: string;
  totalDistanceM?: number | null; targetSpeedKmh?: number | null; segments?: Segment[]; monitoringStatus?: MonitoringStatus | null;
  metrics?: string[];
  alerts?: { to: string; role: string; channel: string; at: string; seen: boolean }[];
  decision: null | {
    type: 'STOP_VET' | 'ADJUST_CONTINUE'; by: string; at: string; note: string; caseId?: string;
    adjustment?: Adjustment;
  };
  evaluation: null | { score: number; comment: string; by: string; at: string };
  simulated?: boolean; consecutiveExceedCount?: number; trainingAlerts?: TrainingAlert[]; pausedAtMs?: number | null;
  recoveryState?: 'RECOVERING' | 'RECOVERED' | null; recoveryStartedMs?: number | null; recoveryDurationSeconds?: number | null;
  distanceCoveredM?: number; adjustmentCount?: number; summary?: SimSummary | null;
  canGroomStop?: boolean | null; stoppedBy?: 'TRAINER' | 'GROOM' | null; waitingVet?: boolean; stopCaseCode?: string | null;
}

export interface Tournament {
  id: string; name: string; organizer: string; date: string; venue: string; distance: string;
  deadline: string; conditions: string; source: string; finished?: boolean;
}
export type ProposalStatus =
  | 'PROPOSED' | 'WAITING_VET_EXAM' | 'VET_FAILED' | 'WAITING_OWNER' | 'OWNER_DECLINED'
  | 'READY_TO_SUBMIT' | 'SUBMITTED' | 'REJECTED_BY_ORGANIZER' | 'RESULT_RECORDED'
  | 'WAITLISTED' | 'WAITING_TRAINER' | 'WAITING_PAYMENT' | 'REGISTERED' | 'TRAINER_REJECTED' | 'TRAINER_EXPIRED'
  | 'OWNER_REVIEW' | 'OWNER_EXPIRED'
  | 'VET_EXPIRED' | 'PAYMENT_EXPIRED' | 'CANCELLED' | 'INELIGIBLE' | 'NO_SLOT';
export interface RaceProposal {
  id: string; beId?: number; horseId: string; horseName: string; owner: string; tournamentId: string; status: ProposalStatus; examDeadline?: string | null;
  createdAt: string; createdBy: string; note?: string;
  history: { at: string; who: string; text: string; tone?: 'success' | 'danger' | 'warning' | 'info' }[];
  vetResult: null | { pass: boolean; by: string; at: string; note: string; conditions?: string };
  ownerResponse: null | { agree: boolean; at: string; reason?: string };
  result: null | { rank: number; time: string; note?: string };
  organizerReason?: string;
}
export interface Vaccination {
  id: string; horseId: string; horse: string; type: string; due: string; status: 'DUE_SOON' | 'SCHEDULED' | 'POSTPONED' | 'DONE'; note?: string;
  kind?: 'VACCINE' | 'DEWORM'; cycleMonths?: number; doneAt?: string; lot?: string; by?: string;
  itemId?: number | null; itemName?: string | null; dosePerHorse?: number | null;
  requisitionCode?: string | null; requisitionStatus?: string | null; requisitionRejectReason?: string | null;
  canExecute?: boolean | null; executeBlockedReason?: string | null;
}
export interface Stall {
  id: string; zone: string; horseId: string | null; horse: string | null; status: 'CLEAN' | 'NEEDS_CLEANING' | 'MAINTENANCE'; groom: string;
  otherTrainer?: boolean;
}
export interface Groom { id: string; name: string; zones: string[] }
