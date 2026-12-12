import React, { useCallback, useRef, useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { formatDate, appTodayIso, monthGrid, outOfRange, parseDateText, shiftMonth, splitIso, WEEKDAY_HEAD } from './logic';
import { Popover } from './Popover';
import './datePicker.css';

export interface DatePickerProps {
  value: string;
  onChange: (iso: string) => void;
  min?: string;
  max?: string;
  today?: string;
  id?: string;
  className?: string;
  style?: React.CSSProperties;
  disabled?: boolean;
  placeholder?: string;
  'aria-label'?: string;
  'aria-invalid'?: boolean;
  'data-testid'?: string;
}

const CalendarPanel: React.FC<{ value: string; min?: string; max?: string; today: string; testId: string; onPick: (iso: string) => void }> = ({ value, min, max, today, testId, onPick }) => {
  const start = splitIso(/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : today);
  const [view, setView] = useState({ y: start.y, m: start.m });
  const cells = monthGrid(view.y, view.m);
  const go = (by: number) => setView(shiftMonth(view.y, view.m, by));
  return (
    <div className="ht-dp__cal">
      <div className="ht-dp__head">
        <b data-testid={`${testId}-month`}>Tháng {view.m}, {view.y}</b>
        <span>
          <button type="button" className="ht-dp__nav" data-testid={`${testId}-prev`} aria-label="Tháng trước" onClick={() => go(-1)}><Icon name="back" size={16} /></button>
          <button type="button" className="ht-dp__nav" data-testid={`${testId}-next`} aria-label="Tháng sau" onClick={() => go(1)}><Icon name="arrow" size={16} /></button>
        </span>
      </div>
      <div className="ht-dp__grid" role="grid">
        {WEEKDAY_HEAD.map((w) => <span key={w} className="ht-dp__dow" role="columnheader">{w}</span>)}
        {cells.map((c) => {
          const blocked = outOfRange(c.iso, min, max);
          return (
            <button key={c.iso} type="button" role="gridcell" className="ht-dp__day" data-out={!c.inMonth || undefined} data-today={c.iso === today || undefined}
              aria-selected={c.iso === value} disabled={blocked} data-testid={`${testId}-day-${c.iso}`} aria-label={formatDate(c.iso)} onClick={() => onPick(c.iso)}>
              {c.day}
            </button>
          );
        })}
      </div>
      <div className="ht-dp__foot">
        <button type="button" className="ht-dp__link" data-testid={`${testId}-today`} disabled={outOfRange(today, min, max)} onClick={() => onPick(today)}>Hôm nay</button>
      </div>
    </div>
  );
};

export const DatePicker: React.FC<DatePickerProps> = ({ value, onChange, min, max, today = appTodayIso(), id, className = 'ht-input', style, disabled, placeholder = 'dd/mm/yyyy', 'aria-label': ariaLabel, 'aria-invalid': ariaInvalid, 'data-testid': testId = 'date-picker' }) => {
  const wrap = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const close = useCallback(() => setOpen(false), []);
  const text = draft ?? formatDate(value);

  const type = (next: string) => {
    setDraft(next);
    const parsed = parseDateText(next);
    if (parsed) onChange(parsed);
    else if (!next.trim()) onChange('');
  };
  const pick = (iso: string) => { setDraft(null); onChange(iso); setOpen(false); };

  return (
    <div ref={wrap} className="ht-dp" style={style}>
      <input id={id} type="text" inputMode="numeric" autoComplete="off" className={`${className} ht-dp__input`} value={text} placeholder={placeholder} disabled={disabled}
        aria-label={ariaLabel} aria-invalid={ariaInvalid || undefined} aria-haspopup="dialog" aria-expanded={open} data-testid={testId} data-value={value} data-min={min} data-max={max}
        onChange={(e) => type(e.target.value)} onClick={() => !disabled && setOpen(true)} onBlur={() => setDraft(null)}
        onKeyDown={(e) => { if (e.key === 'ArrowDown' || (e.key === 'Enter' && !open)) { e.preventDefault(); setOpen(true); } }} />
      <button type="button" className="ht-dp__toggle" tabIndex={-1} disabled={disabled} aria-label="Mở lịch" data-testid={`${testId}-toggle`} onClick={() => setOpen((o) => !o)}>
        <Icon name="calendar" size={16} />
      </button>
      {open && (
        <Popover anchor={wrap} onClose={close} testId={`${testId}-panel`}>
          <CalendarPanel value={value} min={min} max={max} today={today} testId={testId} onPick={pick} />
        </Popover>
      )}
    </div>
  );
};
