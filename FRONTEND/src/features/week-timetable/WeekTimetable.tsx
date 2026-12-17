import React from 'react';
import { Badge, Panel } from '../../components/ui/Ht';
import { Icon } from '../../components/ui/Icon';
import { OUTSIDE_SLOT, SLOTS, dmyKey, mondayOf, shiftDays, slotOf, slotStart, weekDays, weekRange } from './logic';
import type { TimetableEntry } from './types';
import './weekTimetable.css';

interface Props {
  title?: string;
  monday: string;
  today: string;
  entries: TimetableEntry[];
  onWeek: (monday: string) => void;
  onOpen: (entry: TimetableEntry) => void;
  onEmptySlot?: (date: string, time: string) => void;
  loading?: boolean;
  legend?: React.ReactNode;
}

const EntryCard: React.FC<{ entry: TimetableEntry; onOpen: (e: TimetableEntry) => void }> = ({ entry, onOpen }) => (
  <button type="button" className="ht-tt__entry" data-kind={entry.kind} data-alert={entry.alert || undefined} data-testid={`tt-entry-${entry.key}`} onClick={() => onOpen(entry)}>
    <span className="ht-tt__entry-title"><Icon name={entry.kind === 'session' ? 'pulse' : 'task'} size={14} />{entry.title}</span>
    <Badge tone={entry.status.tone} plain>{entry.status.label}</Badge>
    {entry.late && <span data-testid={`tt-late-${entry.key}`}><Badge tone="danger" plain>{entry.late}</Badge></span>}
    <span className="ht-tt__entry-time">{entry.time}</span>
    {entry.lines.map((l) => <span key={l} className="ht-tt__entry-line">{l}</span>)}
  </button>
);

export const WeekTimetable: React.FC<Props> = ({ title = 'Thời khóa biểu tuần', monday, today, entries, onWeek, onOpen, onEmptySlot, loading, legend }) => {
  const days = weekDays(monday);
  const inWeek = entries.filter((e) => days.some((d) => d.date === e.date));
  const rows = inWeek.some((e) => slotOf(e.time) === OUTSIDE_SLOT) ? [...SLOTS.map((s) => s.no), OUTSIDE_SLOT] : SLOTS.map((s) => s.no);
  const cell = (date: string, no: number) => inWeek.filter((e) => e.date === date && slotOf(e.time) === no).sort((a, b) => a.time.localeCompare(b.time));
  const past = (date: string) => dmyKey(date) < dmyKey(today);

  return (
    <Panel title={title} sub={<>Tuần ({weekRange(monday)}){loading ? ' · đang tải…' : ''}</>}
      right={(
        <div className="ht-tt__nav" role="group" aria-label="Chọn tuần">
          <button type="button" className="ht-btn ht-btn--ghost ht-btn--sm" data-testid="tt-prev-week" aria-label="Tuần trước" onClick={() => onWeek(shiftDays(monday, -7))}><Icon name="back" size={16} /></button>
          <button type="button" className="ht-btn ht-btn--ghost ht-btn--sm" data-testid="tt-this-week" disabled={monday === mondayOf(today)} onClick={() => onWeek(mondayOf(today))}>Tuần này</button>
          <button type="button" className="ht-btn ht-btn--ghost ht-btn--sm" data-testid="tt-next-week" aria-label="Tuần sau" onClick={() => onWeek(shiftDays(monday, 7))}><Icon name="arrow" size={16} /></button>
        </div>
      )}>
      <div className="ht-tt__scroll">
        <table className="ht-tt" data-testid="week-timetable">
          <thead>
            <tr>
              <th className="ht-tt__slot-head">Slot</th>
              {days.map((d) => (
                <th key={d.date} className={d.date === today ? 'is-today' : undefined} data-testid={`tt-day-${d.date.replace(/\//g, '-')}`}>
                  {d.label}<small>({d.short})</small>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((no) => (
              <tr key={no}>
                <th className="ht-tt__slot" scope="row">
                  {no === OUTSIDE_SLOT ? <><b>Khác</b><small>ngoài khung giờ</small></> : <><b>{no}</b><small>{SLOTS[no - 1].from}–{SLOTS[no - 1].to}</small></>}
                </th>
                {days.map((d) => {
                  const list = cell(d.date, no);
                  const canAdd = !!onEmptySlot && no !== OUTSIDE_SLOT && !past(d.date);
                  return (
                    <td key={d.date} className={d.date === today ? 'is-today' : undefined}>
                      <div className="ht-tt__cell">
                        {list.map((e) => <EntryCard key={e.key} entry={e} onOpen={onOpen} />)}
                        {list.length === 0 && (canAdd
                          ? <button type="button" className="ht-tt__add" data-testid={`tt-add-${d.date.replace(/\//g, '-')}-${no}`} aria-label={`Thêm phiên ${d.label} ${d.short} slot ${no}`} onClick={() => onEmptySlot?.(d.date, slotStart(no))}>+</button>
                          : <span className="ht-tt__empty">-</span>)}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {legend && <div className="ht-tt__legend">{legend}</div>}
    </Panel>
  );
};
