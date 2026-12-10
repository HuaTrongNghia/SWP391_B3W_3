export type InjuryView = '2d' | '3d';

const VIEW_KEY = 'horsetrack_injury_view';

export const readInjuryView = (): InjuryView => {
  try {
    return localStorage.getItem(VIEW_KEY) === '3d' ? '3d' : '2d';
  } catch {
    return '2d';
  }
};

export const saveInjuryView = (view: InjuryView) => {
  try {
    localStorage.setItem(VIEW_KEY, view);
  } catch {
    return;
  }
};
