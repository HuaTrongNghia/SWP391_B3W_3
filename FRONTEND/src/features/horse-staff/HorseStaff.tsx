import React from 'react';
import { groomsText, trainerText, type HorseStaffInfo } from './staffText';

export const HorseStaffRows: React.FC<{ horse: HorseStaffInfo }> = ({ horse }) => (
  <>
    <dt>HLV</dt><dd data-testid="horse-trainer">{trainerText(horse)}</dd>
    <dt>Người chăm ngựa</dt><dd data-testid="horse-grooms">{groomsText(horse)}</dd>
  </>
);

export const HorseStaffInline: React.FC<{ horse: HorseStaffInfo }> = ({ horse }) => (
  <>
    <span>HLV: <b data-testid="horse-trainer">{trainerText(horse)}</b></span>
    <span>Người chăm ngựa: <b data-testid="horse-grooms">{groomsText(horse)}</b></span>
  </>
);
