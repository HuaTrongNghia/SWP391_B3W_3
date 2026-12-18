import { BODY_PARTS } from '../../api/vetApi/labels';

export type InjurySide = 'left' | 'right';
export type InjuryDirection = InjurySide | 'innerLeft' | 'innerRight' | 'front' | 'back' | 'top' | 'bottom';
export type InjurySpot = { x: number; y: number; direction: InjuryDirection };

const DIRECTION_LABEL: Record<InjuryDirection, string> = {
  left: 'bên trái',
  right: 'bên phải',
  innerLeft: 'mặt trong bên trái',
  innerRight: 'mặt trong bên phải',
  front: 'phía trước',
  back: 'phía sau',
  top: 'phía trên',
  bottom: 'phía dưới',
};
const DIRECTIONS = Object.keys(DIRECTION_LABEL) as InjuryDirection[];

export const VIEW_DIRECTIONS: { direction: InjuryDirection; label: string }[] = [
  { direction: 'left', label: 'Bên trái' },
  { direction: 'right', label: 'Bên phải' },
  { direction: 'front', label: 'Phía trước' },
  { direction: 'back', label: 'Phía sau' },
  { direction: 'top', label: 'Phía trên' },
  { direction: 'bottom', label: 'Phía dưới' },
];

export const sideOf = (direction: InjuryDirection): InjurySide | null => {
  if (direction === 'left' || direction === 'innerLeft') return 'left';
  if (direction === 'right' || direction === 'innerRight') return 'right';
  return null;
};

const namedSide = (part: string): InjurySide | null => (/\btrái$/.test(part) ? 'left' : /phải$/.test(part) ? 'right' : null);

export const directionOfPart = (part: string): InjuryDirection => {
  const tagged = DIRECTIONS.find((d) => part.endsWith(`(${DIRECTION_LABEL[d]})`));
  return tagged ?? namedSide(part) ?? 'left';
};

export const partWithDirection = (part: string, direction: InjuryDirection) =>
  (namedSide(part) === direction ? part : `${part} (${DIRECTION_LABEL[direction]})`);

export const partFitsDirection = (part: string, direction: InjuryDirection) => {
  const named = namedSide(part);
  const side = sideOf(direction);
  return !named || !side || named === side;
};

export const partSpot = (part: string, side: InjurySide): InjurySpot | null => {
  const drawn = BODY_PARTS.find((b) => b.part === part.replace(/phải$/, 'trái'));
  return drawn ? { x: drawn.x, y: drawn.y, direction: namedSide(part) ?? side } : null;
};

export const nearestPart = (spot: InjurySpot, side: InjurySide) => {
  const wanted = sideOf(spot.direction) ?? side;
  const away = (part: string) => {
    const p = partSpot(part, wanted);
    return p ? Math.hypot(p.x - spot.x, p.y - spot.y) : Infinity;
  };
  return BODY_PARTS.map((b) => b.part)
    .filter((part) => partFitsDirection(part, wanted))
    .reduce((best, part) => (away(part) < away(best) ? part : best));
};
