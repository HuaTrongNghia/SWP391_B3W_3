export interface PhotoHorse { id: string; name: string; photoUrl?: string | null; photoInitial?: string | null }
export const initialOf = (h: Pick<PhotoHorse, 'name' | 'photoInitial'>) => Array.from(h.photoInitial?.trim() || h.name.trim())[0]?.toUpperCase() ?? '?';
