import type { GridDataProvenance, GridMatchRecord, ObjectiveEvent, ObjectiveType, ValidationResult } from './types.ts';

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const VALID_OBJECTIVES = new Set<ObjectiveType>([
  'VoidGrub',
  'Dragon',
  'RiftHerald',
  'FirstTower',
  'Baron',
  'ElderDragon',
  'Inhibitor',
]);
const VALID_PROVENANCE = new Set<GridDataProvenance>([
  'grid_live',
  'validated_import',
  'illustrative_sample',
]);

function isFiniteInRange(val: unknown, min: number, max: number): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= min && val <= max;
}

function cleanText(val: unknown, maxLen: number): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > maxLen) return null;
  return trimmed;
}

export function validateObjectiveEvent(raw: unknown, idx: number): { event?: ObjectiveEvent; errors: string[] } {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { errors: [`objectiveTimeline[${idx}] must be an object.`] };
  }
  const obj = raw as Record<string, unknown>;

  if (!isFiniteInRange(obj.minute, 0, 120)) {
    errors.push(`objectiveTimeline[${idx}].minute must be a number between 0 and 120.`);
  }
  if (typeof obj.type !== 'string' || !VALID_OBJECTIVES.has(obj.type as ObjectiveType)) {
    errors.push(`objectiveTimeline[${idx}].type must be one of ${Array.from(VALID_OBJECTIVES).join(', ')}.`);
  }
  if (obj.team !== 'Blue' && obj.team !== 'Red') {
    errors.push(`objectiveTimeline[${idx}].team must be "Blue" or "Red".`);
  }
  const note = typeof obj.note === 'string' ? obj.note.trim().slice(0, 160) : '';

  if (errors.length > 0) return { errors };

  return {
    event: {
      minute: Number((obj.minute as number).toFixed(2)),
      type: obj.type as ObjectiveType,
      team: obj.team as 'Blue' | 'Red',
      note: note || `${obj.type} secured by ${obj.team} side`,
    },
    errors: [],
  };
}

export function validateGridMatchPayload(
  raw: unknown,
  defaultProvenance: GridDataProvenance = 'validated_import'
): ValidationResult<GridMatchRecord> {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, errors: ['Match payload must be a JSON object.'] };
  }

  const obj = raw as Record<string, unknown>;

  const id = typeof obj.id === 'string' && SAFE_ID_RE.test(obj.id.trim()) ? obj.id.trim() : null;
  if (!id) errors.push('id is required (1-64 alphanumeric, hyphen, or underscore characters).');

  let seriesId: string | undefined;
  if (obj.seriesId !== undefined && obj.seriesId !== null && obj.seriesId !== '') {
    if (typeof obj.seriesId === 'string' && SAFE_ID_RE.test(obj.seriesId.trim())) {
      seriesId = obj.seriesId.trim();
    } else {
      errors.push('seriesId must be 1-64 alphanumeric, hyphen, or underscore characters.');
    }
  }

  const opponent = cleanText(obj.opponent, 80);
  if (!opponent) errors.push('opponent is required (non-empty string, max 80 chars).');

  const tournament = cleanText(obj.tournament, 80);
  if (!tournament) errors.push('tournament is required (non-empty string, max 80 chars).');

  const patch = cleanText(obj.patch, 16);
  if (!patch) errors.push('patch is required (e.g. "15.4").');

  if (obj.side !== 'Blue' && obj.side !== 'Red') {
    errors.push('side must be "Blue" or "Red".');
  }
  if (obj.result !== 'Win' && obj.result !== 'Loss') {
    errors.push('result must be "Win" or "Loss".');
  }

  if (!isFiniteInRange(obj.durationMin, 5, 120)) errors.push('durationMin must be between 5 and 120.');
  if (!isFiniteInRange(obj.goldDiff15, -25000, 25000)) errors.push('goldDiff15 must be between -25000 and 25000.');
  if (!isFiniteInRange(obj.drakesControlled, 0, 8)) errors.push('drakesControlled must be between 0 and 8.');
  if (!isFiniteInRange(obj.grubsControlled, 0, 6)) errors.push('grubsControlled must be between 0 and 6.');
  if (!isFiniteInRange(obj.baronsControlled, 0, 8)) errors.push('baronsControlled must be between 0 and 8.');
  if (!isFiniteInRange(obj.firstTowerPct, 0, 100)) errors.push('firstTowerPct must be between 0 and 100.');
  if (!isFiniteInRange(obj.visionScorePerMin, 0, 8)) errors.push('visionScorePerMin must be between 0 and 8.');
  if (!isFiniteInRange(obj.macroRating, 0, 100)) errors.push('macroRating must be between 0 and 100.');

  const timeline: ObjectiveEvent[] = [];
  if (obj.objectiveTimeline !== undefined) {
    if (!Array.isArray(obj.objectiveTimeline) || obj.objectiveTimeline.length > 60) {
      errors.push('objectiveTimeline must be an array with at most 60 events.');
    } else {
      obj.objectiveTimeline.forEach((ev, idx) => {
        const res = validateObjectiveEvent(ev, idx);
        if (res.errors.length > 0) errors.push(...res.errors);
        else if (res.event) timeline.push(res.event);
      });
    }
  }

  timeline.sort((a, b) => a.minute - b.minute);

  const provenance: GridDataProvenance =
    typeof obj.provenance === 'string' && VALID_PROVENANCE.has(obj.provenance as GridDataProvenance)
      ? (obj.provenance as GridDataProvenance)
      : defaultProvenance;

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors: [],
    data: {
      id: id!,
      seriesId,
      opponent: opponent!,
      tournament: tournament!,
      patch: patch!,
      side: obj.side as 'Blue' | 'Red',
      result: obj.result as 'Win' | 'Loss',
      durationMin: Number((obj.durationMin as number).toFixed(1)),
      goldDiff15: Math.round(obj.goldDiff15 as number),
      drakesControlled: Math.round(obj.drakesControlled as number),
      grubsControlled: Math.round(obj.grubsControlled as number),
      baronsControlled: Math.round(obj.baronsControlled as number),
      firstTowerPct: Math.round(obj.firstTowerPct as number),
      visionScorePerMin: Number((obj.visionScorePerMin as number).toFixed(2)),
      macroRating: Math.round(obj.macroRating as number),
      provenance,
      ingestedAt: new Date().toISOString(),
      objectiveTimeline: timeline,
    },
  };
}
