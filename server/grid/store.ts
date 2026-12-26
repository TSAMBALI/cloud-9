import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { GridAggregateStats, GridMatchRecord } from './types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BASE_DATA_DIR = path.resolve(__dirname, '..', '..', 'data');
const STORE_PATH = path.resolve(BASE_DATA_DIR, 'grid_history.json');

// Boundary verification prevents any unintended path escape
if (!STORE_PATH.startsWith(BASE_DATA_DIR + path.sep)) {
  throw new Error('Resolved GRID store path escapes data directory.');
}

const SEED_MATCHES: GridMatchRecord[] = [
  {
    id: 'm1', opponent: 'Team A (Scrim Sample)', tournament: 'Spring Split Prep', patch: '15.4', side: 'Blue', result: 'Win',
    durationMin: 29.4, goldDiff15: 1840, drakesControlled: 4, grubsControlled: 5, baronsControlled: 1, firstTowerPct: 100, visionScorePerMin: 2.38, macroRating: 84,
    provenance: 'illustrative_sample', ingestedAt: '2026-12-20T10:00:00.000Z',
    objectiveTimeline: [
      { minute: 6.2, type: 'VoidGrub', team: 'Blue', note: 'First 3 Void Grubs secured after mid priority' },
      { minute: 8.5, type: 'Dragon', team: 'Blue', note: 'Infernal Drake control' },
      { minute: 11.4, type: 'VoidGrub', team: 'Blue', note: '2 Grubs traded for bot pressure' },
      { minute: 13.8, type: 'FirstTower', team: 'Blue', note: 'Top outer turret taken with grub buff' },
      { minute: 15.1, type: 'RiftHerald', team: 'Blue', note: 'Herald deployed mid lane' },
      { minute: 20.6, type: 'Dragon', team: 'Blue', note: 'Soul point contest won' },
      { minute: 23.4, type: 'Baron', team: 'Blue', note: 'Uncontested Baron setup via river vision' },
      { minute: 26.8, type: 'Inhibitor', team: 'Blue', note: 'Mid + bot inhibitors broken' },
    ],
  },
  {
    id: 'm2', opponent: 'Team B (Scrim Sample)', tournament: 'Spring Split Prep', patch: '15.4', side: 'Red', result: 'Loss',
    durationMin: 34.8, goldDiff15: -920, drakesControlled: 1, grubsControlled: 2, baronsControlled: 0, firstTowerPct: 0, visionScorePerMin: 2.02, macroRating: 61,
    provenance: 'illustrative_sample', ingestedAt: '2026-12-21T10:00:00.000Z',
    objectiveTimeline: [
      { minute: 6.6, type: 'VoidGrub', team: 'Blue', note: 'Opponent contested river first' },
      { minute: 9.2, type: 'Dragon', team: 'Red', note: 'Cloud Drake cross-map trade' },
      { minute: 14.3, type: 'FirstTower', team: 'Blue', note: 'Bot lane dive forced outer turret' },
      { minute: 24.5, type: 'Baron', team: 'Blue', note: 'Lost vision control around pit' },
    ],
  },
  {
    id: 'm3', opponent: 'Team C (Scrim Sample)', tournament: 'Regional Qualifier', patch: '15.4', side: 'Blue', result: 'Win',
    durationMin: 27.1, goldDiff15: 2450, drakesControlled: 3, grubsControlled: 6, baronsControlled: 1, firstTowerPct: 100, visionScorePerMin: 2.54, macroRating: 89,
    provenance: 'illustrative_sample', ingestedAt: '2026-12-22T10:00:00.000Z',
    objectiveTimeline: [
      { minute: 6.1, type: 'VoidGrub', team: 'Blue', note: 'Clean 3-0 first grub spawn' },
      { minute: 7.9, type: 'Dragon', team: 'Blue', note: 'Ocean Drake soloed on tempo' },
      { minute: 11.2, type: 'VoidGrub', team: 'Blue', note: 'Full 6-grub lock completed' },
      { minute: 12.6, type: 'FirstTower', team: 'Blue', note: 'Fast mid siege' },
      { minute: 21.8, type: 'Baron', team: 'Blue', note: 'Snowball Baron finish' },
    ],
  },
  {
    id: 'm4', opponent: 'Team D (Scrim Sample)', tournament: 'Regional Qualifier', patch: '15.3', side: 'Red', result: 'Win',
    durationMin: 36.2, goldDiff15: -310, drakesControlled: 3, grubsControlled: 3, baronsControlled: 2, firstTowerPct: 0, visionScorePerMin: 2.41, macroRating: 78,
    provenance: 'illustrative_sample', ingestedAt: '2026-12-22T16:00:00.000Z',
    objectiveTimeline: [
      { minute: 7.1, type: 'Dragon', team: 'Blue', note: 'Early mountain conceded' },
      { minute: 14.9, type: 'FirstTower', team: 'Blue', note: 'Held bot turret until 14:54' },
      { minute: 22.8, type: 'Baron', team: 'Red', note: 'Flip won after Azir shuffle' },
      { minute: 31.4, type: 'Baron', team: 'Red', note: 'Second Baron closed series' },
    ],
  },
  {
    id: 'm5', opponent: 'Team E (Scrim Sample)', tournament: 'Scrim Block 04', patch: '15.3', side: 'Blue', result: 'Win',
    durationMin: 31.0, goldDiff15: 1120, drakesControlled: 4, grubsControlled: 4, baronsControlled: 1, firstTowerPct: 100, visionScorePerMin: 2.29, macroRating: 80,
    provenance: 'illustrative_sample', ingestedAt: '2026-12-23T12:00:00.000Z',
    objectiveTimeline: [
      { minute: 6.4, type: 'VoidGrub', team: 'Blue', note: 'Two early grubs taken' },
      { minute: 10.2, type: 'Dragon', team: 'Blue', note: 'Hextech Drake secured' },
      { minute: 14.1, type: 'FirstTower', team: 'Blue', note: 'Top tower rotation' },
      { minute: 24.9, type: 'Baron', team: 'Blue', note: 'Clean post-pick Baron' },
    ],
  },
  {
    id: 'm6', opponent: 'Team F (Scrim Sample)', tournament: 'Scrim Block 04', patch: '15.3', side: 'Red', result: 'Loss',
    durationMin: 26.5, goldDiff15: -2140, drakesControlled: 1, grubsControlled: 1, baronsControlled: 0, firstTowerPct: 0, visionScorePerMin: 1.88, macroRating: 53,
    provenance: 'illustrative_sample', ingestedAt: '2026-12-24T12:00:00.000Z',
    objectiveTimeline: [
      { minute: 6.3, type: 'VoidGrub', team: 'Blue', note: 'Early skirmish loss' },
      { minute: 12.2, type: 'FirstTower', team: 'Blue', note: 'Bot lane turret lost early' },
      { minute: 21.3, type: 'Baron', team: 'Blue', note: 'Opponent accelerated end' },
    ],
  },
  {
    id: 'm7', opponent: 'Team G (Scrim Sample)', tournament: 'Playoff Simulation', patch: '15.4', side: 'Blue', result: 'Win',
    durationMin: 32.7, goldDiff15: 940, drakesControlled: 3, grubsControlled: 5, baronsControlled: 1, firstTowerPct: 100, visionScorePerMin: 2.46, macroRating: 82,
    provenance: 'illustrative_sample', ingestedAt: '2026-12-25T10:00:00.000Z',
    objectiveTimeline: [
      { minute: 6.5, type: 'VoidGrub', team: 'Blue', note: 'Strong river control' },
      { minute: 13.7, type: 'FirstTower', team: 'Blue', note: 'Mid outer cracked' },
      { minute: 25.4, type: 'Baron', team: 'Blue', note: 'Side wave bait executed' },
    ],
  },
  {
    id: 'm8', opponent: 'Team H (Scrim Sample)', tournament: 'Playoff Simulation', patch: '15.4', side: 'Red', result: 'Win',
    durationMin: 33.4, goldDiff15: 620, drakesControlled: 4, grubsControlled: 4, baronsControlled: 1, firstTowerPct: 100, visionScorePerMin: 2.35, macroRating: 85,
    provenance: 'illustrative_sample', ingestedAt: '2026-12-25T15:00:00.000Z',
    objectiveTimeline: [
      { minute: 6.8, type: 'VoidGrub', team: 'Red', note: 'Counter-jungled opening wave' },
      { minute: 9.0, type: 'Dragon', team: 'Red', note: 'Stacked early drakes' },
      { minute: 14.2, type: 'FirstTower', team: 'Red', note: 'First brick secured bot' },
      { minute: 26.2, type: 'Baron', team: 'Red', note: 'Soul + Baron double threat' },
    ],
  },
];

interface PersistedFile {
  updatedAt: string;
  matches: GridMatchRecord[];
}

function ensureStore(): PersistedFile {
  if (!fs.existsSync(BASE_DATA_DIR)) {
    fs.mkdirSync(BASE_DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial: PersistedFile = {
      updatedAt: new Date().toISOString(),
      matches: SEED_MATCHES,
    };
    writeStore(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<PersistedFile>;
    if (!Array.isArray(parsed.matches)) {
      throw new Error('Malformed store file');
    }
    return {
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      matches: parsed.matches,
    };
  } catch {
    const fallback: PersistedFile = { updatedAt: new Date().toISOString(), matches: SEED_MATCHES };
    writeStore(fallback);
    return fallback;
  }
}

function writeStore(data: PersistedFile): void {
  const tmpPath = path.resolve(BASE_DATA_DIR, `grid_history.${Date.now()}.tmp`);
  if (!tmpPath.startsWith(BASE_DATA_DIR + path.sep)) {
    throw new Error('Invalid temp store path.');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function loadGridHistory(): PersistedFile {
  return ensureStore();
}

export function upsertGridMatches(incoming: GridMatchRecord[]): {
  added: number;
  updated: number;
  total: number;
  updatedAt: string;
} {
  const store = ensureStore();
  const byId = new Map<string, GridMatchRecord>(store.matches.map((m) => [m.id, m]));
  let added = 0;
  let updated = 0;

  for (const match of incoming) {
    if (byId.has(match.id)) updated++;
    else added++;
    byId.set(match.id, match);
  }

  const next: PersistedFile = {
    updatedAt: new Date().toISOString(),
    matches: Array.from(byId.values()),
  };
  writeStore(next);
  return { added, updated, total: next.matches.length, updatedAt: next.updatedAt };
}

export function computeGridAggregates(matches: GridMatchRecord[]): GridAggregateStats {
  if (matches.length === 0) {
    return {
      totalMatches: 0,
      winRatePct: 0,
      blueSideWinRatePct: 0,
      redSideWinRatePct: 0,
      avgGoldDiff15: 0,
      avgDrakes: 0,
      avgGrubs: 0,
      avgBarons: 0,
      avgVisionPerMin: 0,
      avgDurationMin: 0,
      firstTowerRatePct: 0,
    };
  }
  const n = matches.length;
  const wins = matches.filter((m) => m.result === 'Win').length;
  const blue = matches.filter((m) => m.side === 'Blue');
  const red = matches.filter((m) => m.side === 'Red');
  const blueWins = blue.filter((m) => m.result === 'Win').length;
  const redWins = red.filter((m) => m.result === 'Win').length;

  return {
    totalMatches: n,
    winRatePct: Math.round((wins / n) * 100),
    blueSideWinRatePct: blue.length ? Math.round((blueWins / blue.length) * 100) : 0,
    redSideWinRatePct: red.length ? Math.round((redWins / red.length) * 100) : 0,
    avgGoldDiff15: Math.round(matches.reduce((s, m) => s + m.goldDiff15, 0) / n),
    avgDrakes: Number((matches.reduce((s, m) => s + m.drakesControlled, 0) / n).toFixed(2)),
    avgGrubs: Number((matches.reduce((s, m) => s + m.grubsControlled, 0) / n).toFixed(2)),
    avgBarons: Number((matches.reduce((s, m) => s + m.baronsControlled, 0) / n).toFixed(2)),
    avgVisionPerMin: Number((matches.reduce((s, m) => s + m.visionScorePerMin, 0) / n).toFixed(2)),
    avgDurationMin: Number((matches.reduce((s, m) => s + m.durationMin, 0) / n).toFixed(1)),
    firstTowerRatePct: Math.round(matches.reduce((s, m) => s + m.firstTowerPct, 0) / n),
  };
}
