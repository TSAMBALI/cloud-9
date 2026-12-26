export type ModuleId =
  | 'overview'
  | 'analytics'
  | 'draft'
  | 'agents'
  | 'catalogue'
  | 'metaxr'
  | 'geomap'
  | 'tensorrt'
  | 'nebius'
  | 'vsplatform'
  | 'declaration';

export type CapabilityStatus = 'Implemented' | 'Tested' | 'Designed';

export interface CapabilityItem {
  id: string;
  name: string;
  family: string;
  version: string;
  status: CapabilityStatus;
  kind: 'Tool' | 'Agent' | 'Function' | 'Workflow Template' | 'Spatial Module';
  purpose: string;
  inputSpec: string;
  outputSpec: string;
  dataSource: string;
  permissionScope: string;
  moduleTarget: ModuleId;
}

export interface CatalogueFamily {
  id: string;
  name: string;
  plannedSlots: number;
  implementedCount: number;
  description: string;
}

export type Role = 'Top' | 'Jungle' | 'Mid' | 'ADC' | 'Support';

export interface Champion {
  id: string;
  name: string;
  role: Role;
  damageType: 'AD' | 'AP' | 'Hybrid' | 'Tank';
  tags: string[];
  engage: number;
  poke: number;
  scaling: number;
  waveclear: number;
  objectiveDps: number;
  earlyPressure: number;
}

export interface TeamMatchRecord {
  id: string;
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
}

export interface AgentProfile {
  id: string;
  name: string;
  role: string;
  modelAdapter: string;
  scope: string;
  samplePrompt: string;
  permissionLevel: string;
}

export interface DraftEvaluationResult {
  blueIdentity: string;
  redIdentity: string;
  bluePowerSpike: string;
  redPowerSpike: string;
  keyRisks: string[];
  recommendedTargets: string[];
  macroPlan: string;
  disclaimer: string;
}

export interface InfrastructureNode {
  id: string;
  name: string;
  provider: string;
  region: string;
  lat: number;
  lng: number;
  latencyMs: number;
  availability: number;
  utilization: number;
  status: 'operational' | 'busy' | 'degraded';
  activeModels: string[];
}

export interface CustomInstructionProfile {
  id: string;
  name: string;
  instructions: string;
  updatedAt: string;
}

export interface CulturalBridgeResult {
  xrExperienceConcept: string;
  vsWorkspaceTheme: string;
  recommendations: {
    domain: string;
    title: string;
    rationale: string;
    platformFit: string;
  }[];
  affinityMetrics: {
    axis: string;
    userScore: number;
    metaXrFit: number;
    vsPlatformFit: number;
  }[];
  provenanceNote: string;
}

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

export interface GridStatusResponse {
  gridConfigured: boolean;
  storedMatches: number;
  updatedAt: string;
  provenanceBreakdown: Record<GridDataProvenance, number>;
}

