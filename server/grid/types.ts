export type GridDataProvenance = 'grid_live' | 'validated_import' | 'illustrative_sample';

export type ObjectiveType =
  | 'VoidGrub'
  | 'Dragon'
  | 'RiftHerald'
  | 'FirstTower'
  | 'Baron'
  | 'ElderDragon'
  | 'Inhibitor';

export interface ObjectiveEvent {
  minute: number;
  type: ObjectiveType;
  team: 'Blue' | 'Red';
  note: string;
}

export interface GridMatchRecord {
  id: string;
  seriesId?: string;
  opponent: string;
  tournament: string;
  patch: string;
  side: 'Blue' | 'Red';
  result: 'Win' | 'Loss';
  durationMin: number;
  goldDiff15: number;
  drakesControlled: number;
  grubsControlled: number;
  baronsControlled: number;
  firstTowerPct: number;
  visionScorePerMin: number;
  macroRating: number;
  provenance: GridDataProvenance;
  ingestedAt: string;
  objectiveTimeline: ObjectiveEvent[];
}

export interface ValidationResult<T> {
  ok: boolean;
  data?: T;
  errors: string[];
}

export interface GridAggregateStats {
  totalMatches: number;
  winRatePct: number;
  blueSideWinRatePct: number;
  redSideWinRatePct: number;
  avgGoldDiff15: number;
  avgDrakes: number;
  avgGrubs: number;
  avgBarons: number;
  avgVisionPerMin: number;
  avgDurationMin: number;
  firstTowerRatePct: number;
}
