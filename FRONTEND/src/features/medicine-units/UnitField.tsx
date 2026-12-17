import React from 'react';
import { MEDICINE_UNITS, isMedicine, isPackUnit, unitLabel } from './units';

interface Props { category: string; value: string; savedUnit: string; onChange: (unit: string) => void }

export const UnitField: React.FC<Props> = ({ category, value, savedUnit, onChange }) => {
  const medicine = isMedicine(category);
  const options = [...new Set([...MEDICINE_UNITS, ...[savedUnit, value].map(unitLabel).filter(Boolean)])];
  const changed = !!savedUnit && unitLabel(savedUnit) !== unitLabel(value);
  return (
    <div className="ht-field" style={{ margin: 0 }}>
      <label className="ht-label" htmlFor="item-unit">Đơn vị tính<span className="ht-req">*</span></label>
      {medicine ? (
        <select id="item-unit" data-testid="item-unit" className="ht-select" style={{ height: 44, width: '100%', fontSize: 14 }} value={unitLabel(value)} onChange={(e) => onChange(e.target.value)}>
          <option value="">— Chọn đơn vị —</option>
          {options.map((u) => <option key={u} value={u}>{u}{isPackUnit(u) ? '' : ' (đơn vị cũ)'}</option>)}
        </select>
      ) : <input id="item-unit" data-testid="item-unit" className="ht-input" value={value} placeholder="VD: kg, cái, bao" onChange={(e) => onChange(e.target.value)} />}
      {changed && <small data-testid="item-unit-warning" style={{ color: 'var(--warning-ink)' }}>Số tồn, đơn giá và ngưỡng không tự quy đổi từ {unitLabel(savedUnit)}. Hãy sửa lại đơn giá, ngưỡng và dùng “Cập nhật tồn › Điều chỉnh”.</small>}
    </div>
  );
};
