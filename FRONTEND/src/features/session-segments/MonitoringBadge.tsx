import React from 'react';
import type { MonitoringStatus } from '../../api/trainerApi';
import { Badge } from '../../components/ui/Ht';
import { MONITORING_LABEL } from './segments';

export const MonitoringBadge: React.FC<{ status?: MonitoringStatus | null }> = ({ status }) => {
  const label = status ? MONITORING_LABEL[status] : undefined;
  return label ? <span data-testid="monitoring-status"><Badge tone={label[1]}>{label[0]}</Badge></span> : null;
};
