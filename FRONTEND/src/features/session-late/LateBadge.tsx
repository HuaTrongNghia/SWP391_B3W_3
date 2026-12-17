import React from 'react';
import { Badge } from '../../components/ui/Ht';
import { LATE_AFTER_MINUTES } from './logic';

export const LateBadge: React.FC<{ text: string; testId?: string }> = ({ text, testId = 'session-late-badge' }) => (text
  ? <span data-testid={testId} title={`Quá ${LATE_AFTER_MINUTES} phút kể từ giờ hẹn mà buổi tập chưa hoàn thành`}><Badge tone="danger">{text}</Badge></span>
  : null);
