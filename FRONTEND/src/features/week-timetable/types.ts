import type { Tone } from '../../components/ui/Ht';

export interface TimetableEntry {
  key: string;
  date: string;
  time: string;
  kind: 'session' | 'task';
  title: string;
  lines: string[];
  status: { label: string; tone: Tone };
  late?: string;
  alert?: boolean;
}
