import React, { useCallback, useRef, useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { appTodayIso, formatMonth, MONTH_SHORT, outOfRange, parseMonthText } from './logic';
import { Popover } from './Popover';
import './datePicker.css';

export interface MonthPickerProps {
  value: string;
  onChange: (ym: string) => void;
  min?: string;
  max?: string;
  id?: string;
  className?: string;
  style?: React.CSSProperties;
  disabled?: boolean;
  'aria-label'?: string;
  'data-testid'?: string;
}

const pad = (n: number) => String(n).padStart(2, '0');

export const MonthPicker: React.FC<MonthPickerProps> = ({ value, onChange, min, max, id, className = 'ht-input', style, disabled, 'aria-label': ariaLabel, 'data-testid': testId = 'month-picker' }) => {
  const wrap = useRef<HTMLDivElement | null>(null);
  const current = appTodayIso().slice(0, 7);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [year, setYear] = useState(Number((value || current).slice(0, 4)));
  const close = useCallback(() => setOpen(false), []);

  const type = (next: string) => {
    setDraft(next);
    const parsed = parseMonthText(next);
    if (parsed) { onChange(parsed); setYear(Number(parsed.slice(0, 4))); }
  };
  const pick = (ym: string) => { setDraft(null); onChange(ym); setOpen(false); };

  return (
    <div ref={wrap} className="ht-dp" style={style}>
      <input id={id} type="text" inputMode="numeric" autoComplete="off" className={`${className} ht-dp__input`} value={draft ?? formatMonth(value)} placeholder="mm/yyyy" disabled={disabled}
        aria-label={ariaLabel} aria-haspopup="dialog" aria-expanded={open} data-testid={testId} data-value={value}
        onChange={(e) => type(e.target.value)} onClick={() => !disabled && setOpen(true)} onBlur={() => setDraft(null)} />
      <button type="button" className="ht-dp__toggle" tabIndex={-1} disabled={disabled} aria-label="Mở bảng tháng" data-testid={`${testId}-toggle`} onClick={() => setOpen((o) => !o)}>
        <Icon name="calendar" size={16} />
      </button>
      {open && (
        <Popover anchor={wrap} onClose={close} testId={`${testId}-panel`}>
          <div className="ht-dp__cal">
            <div className="ht-dp__head">
              <b data-testid={`${testId}-year`}>Năm {year}</b>
              <span>
                <button type="button" className="ht-dp__nav" aria-label="Năm trước" data-testid={`${testId}-prev`} onClick={() => setYear(year - 1)}><Icon name="back" size={16} /></button>
                <button type="button" className="ht-dp__nav" aria-label="Năm sau" data-testid={`${testId}-next`} onClick={() => setYear(year + 1)}><Icon name="arrow" size={16} /></button>
              </span>
            </div>
            <div className="ht-dp__months">
              {MONTH_SHORT.map((label, i) => {
                const ym = `${year}-${pad(i + 1)}`;
                return (
                  <button key={ym} type="button" className="ht-dp__month" aria-selected={ym === value} data-today={ym === current || undefined} disabled={outOfRange(ym, min, max)}
                    data-testid={`${testId}-month-${ym}`} onClick={() => pick(ym)}>{label}</button>
                );
              })}
            </div>
          </div>
        </Popover>
      )}
    </div>
  );
};
