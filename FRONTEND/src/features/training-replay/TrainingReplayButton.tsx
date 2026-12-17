import React, { useState } from 'react';
import type { TrainingSession } from '../../api/trainerApi/types';
import { Icon } from '../../components/ui/Icon';
import { hasReplay } from './hasReplay';
import { TrainingReplayDialog } from './TrainingReplayDialog';

export const TrainingReplayButton: React.FC<{ session: TrainingSession }> = ({ session }) => {
  const [open, setOpen] = useState(false);
  if (!hasReplay(session)) return null;
  return (
    <>
      <button type="button" className="ht-btn ht-btn--secondary ht-btn--sm" data-testid={`replay-session-${session.id}`} onClick={() => setOpen(true)}>
        <Icon name="pulse" size={14} />Xem quá trình tập
      </button>
      {open && <TrainingReplayDialog session={session} onClose={() => setOpen(false)} />}
    </>
  );
};
