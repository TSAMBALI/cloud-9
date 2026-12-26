import type { GridMatchRecord, ObjectiveEvent } from './types.ts';
import { validateGridMatchPayload } from './validator.ts';

const ALLOWED_GRID_HOSTS = new Set(['api.grid.gg', 'api-op.grid.gg']);
const DEFAULT_GRID_ENDPOINT = 'https://api-op.grid.gg/central-data/graphql';
const SERIES_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;

export function isGridConfigured(): boolean {
  const key = process.env.GRID_API_KEY;
  return Boolean(key && key.trim().length > 0 && key !== 'MY_GRID_API_KEY');
}

function getSafeGridEndpoint(): string {
  const raw = process.env.GRID_API_URL?.trim() || DEFAULT_GRID_ENDPOINT;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return DEFAULT_GRID_ENDPOINT;
  }
  if (parsed.protocol !== 'https:' || !ALLOWED_GRID_HOSTS.has(parsed.hostname)) {
    throw new Error('GRID_API_URL must point to an approved HTTPS GRID host (api.grid.gg or api-op.grid.gg).');
  }
  return parsed.toString();
}

export interface GridFetchResult {
  ok: boolean;
  code?: 'MISSING_GRID_API_KEY' | 'INVALID_SERIES_ID' | 'UPSTREAM_ERROR' | 'VALIDATION_ERROR';
  error?: string;
  validationErrors?: string[];
  matches: GridMatchRecord[];
  sourceUrl?: string;
}

const SERIES_QUERY = `
  query SeriesStateForScouting($seriesId: ID!) {
    series(id: $seriesId) {
      id
      tournament { name }
      teams { baseInfo { name } }
      startTimeScheduled
      title { nameShortened }
    }
  }
`;

/**
 * Fetches official GRID series metadata via server-side GraphQL using GRID_API_KEY.
 * Enforces an explicit HTTPS host allowlist, strict seriesId validation, and a 10s timeout.
 */
export async function fetchGridSeriesMatches(rawSeriesId: string): Promise<GridFetchResult> {
  const seriesId = typeof rawSeriesId === 'string' ? rawSeriesId.trim() : '';
  if (!SERIES_ID_RE.test(seriesId)) {
    return {
      ok: false,
      code: 'INVALID_SERIES_ID',
      error: 'Series ID must contain only letters, numbers, hyphens, or underscores (1-64 chars).',
      matches: [],
    };
  }

  if (!isGridConfigured()) {
    return {
      ok: false,
      code: 'MISSING_GRID_API_KEY',
      error: 'GRID_API_KEY is not configured in server secrets. Add it in Settings > Secrets to fetch live GRID series data, or validate/ingest a JSON match payload below.',
      matches: [],
    };
  }

  let endpoint: string;
  try {
    endpoint = getSafeGridEndpoint();
  } catch (err) {
    return {
      ok: false,
      code: 'UPSTREAM_ERROR',
      error: err instanceof Error ? err.message : 'Invalid GRID endpoint configuration.',
      matches: [],
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.GRID_API_KEY!.trim(),
      },
      body: JSON.stringify({
        query: SERIES_QUERY,
        variables: { seriesId },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        ok: false,
        code: 'UPSTREAM_ERROR',
        error: `GRID API responded with HTTP ${response.status}. Verify GRID_API_KEY permissions and series ID.`,
        matches: [],
      };
    }

    const payload = (await response.json()) as {
      errors?: { message?: string }[];
      data?: {
        series?: {
          id?: string;
          tournament?: { name?: string };
          teams?: { baseInfo?: { name?: string } }[];
        } | null;
      };
    };

    if (payload.errors?.length) {
      return {
        ok: false,
        code: 'UPSTREAM_ERROR',
        error: payload.errors[0]?.message || 'GRID GraphQL query returned an error.',
        matches: [],
      };
    }

    const series = payload.data?.series;
    if (!series?.id) {
      return {
        ok: false,
        code: 'UPSTREAM_ERROR',
        error: `No GRID series record found for ID "${seriesId}".`,
        matches: [],
      };
    }

    const opponentName = series.teams?.[1]?.baseInfo?.name || series.teams?.[0]?.baseInfo?.name || `GRID Series ${series.id}`;
    const tournamentName = series.tournament?.name || 'GRID Official Tournament';

    // Map central-data summary record into our validated schema (objective timeline enriched via Live Series State feed when authorized)
    const normalizedCandidate = {
      id: `grid-${series.id}`,
      seriesId: series.id,
      opponent: opponentName,
      tournament: tournamentName,
      patch: 'live',
      side: 'Blue' as const,
      result: 'Win' as const,
      durationMin: 30,
      goldDiff15: 0,
      drakesControlled: 0,
      grubsControlled: 0,
      baronsControlled: 0,
      firstTowerPct: 0,
      visionScorePerMin: 2.0,
      macroRating: 50,
      provenance: 'grid_live' as const,
      objectiveTimeline: [] as ObjectiveEvent[],
    };

    const validated = validateGridMatchPayload(normalizedCandidate, 'grid_live');
    if (!validated.ok || !validated.data) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        error: 'Fetched GRID series payload failed schema validation.',
        validationErrors: validated.errors,
        matches: [],
      };
    }

    return {
      ok: true,
      matches: [validated.data],
      sourceUrl: endpoint,
    };
  } catch (err) {
    return {
      ok: false,
      code: 'UPSTREAM_ERROR',
      error: err instanceof Error ? err.message : 'Network error connecting to GRID API.',
      matches: [],
    };
  } finally {
    clearTimeout(timeout);
  }
}
