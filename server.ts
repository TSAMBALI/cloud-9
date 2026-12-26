import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { fetchGridSeriesMatches, isGridConfigured } from './server/grid/client.ts';
import { computeGridAggregates, loadGridHistory, upsertGridMatches } from './server/grid/store.ts';
import type { GridDataProvenance, GridMatchRecord } from './server/grid/types.ts';
import { validateGridMatchPayload } from './server/grid/validator.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

app.use(express.json({ limit: '2mb' }));

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function handleGeminiError(res: express.Response, err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  const lower = message.toLowerCase();
  if (lower.includes('403') || lower.includes('permission_denied') || lower.includes('api_key_invalid')) {
    return res.status(403).json({
      error: 'Gemini API authentication error. Please verify GEMINI_API_KEY in Settings > Secrets.',
      code: 'AUTH_ERROR',
    });
  }
  if (lower.includes('429') || lower.includes('resource_exhausted')) {
    return res.status(429).json({
      error: 'Gemini API quota limit reached. Please check your plan in Settings > Secrets.',
      code: 'QUOTA_EXCEEDED',
    });
  }
  return res.status(500).json({
    error: message || 'Unable to complete Gemini API request.',
    code: 'UPSTREAM_ERROR',
  });
}

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
    gridConfigured: isGridConfigured(),
    qlooConfigured: Boolean(process.env.QLOO_API_KEY),
    timestamp: new Date().toISOString(),
  });
});

// Multi-Agent Intelligence Console endpoint
app.post('/api/gemini/agent', async (req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    return res.status(503).json({
      error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to run live multi-agent reasoning.',
      code: 'MISSING_API_KEY',
    });
  }

  const { agentRole, prompt, contextSummary, customInstructions } = req.body ?? {};
  if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ error: 'A prompt is required.' });
  }

  const roleText = typeof agentRole === 'string' && agentRole.trim() ? agentRole.trim() : 'Scouting Intelligence Agent';
  const safeCustom = typeof customInstructions === 'string' && customInstructions.trim()
    ? `\n\nUser custom instructions:\n${customInstructions.trim().slice(0, 1500)}`
    : '';
  const safeContext = typeof contextSummary === 'string' && contextSummary.trim()
    ? `\n\nObserved application context:\n${contextSummary.trim().slice(0, 3000)}`
    : '';

  const systemInstruction = `You are the ${roleText} inside LLM_AGENT_SUITE — Championship Intelligence & Strategic Analytics Console (Cloud9 x JetBrains Sky's The Limit Hackathon 2026, Category 2: League of Legends Macro Scouting & Draft Management).
Rules:
1. Clearly separate observed data from calculated indicators, model interpretations, and strategic recommendations.
2. Never fabricate official endorsements, partnerships, live GRID API results, or guaranteed tournament outcomes.
3. Be concise, analytical, structured, and useful to a professional esports coach or engineer.${safeCustom}`;

  try {
    const startTime = Date.now();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `${prompt.trim().slice(0, 4000)}${safeContext}`,
      system_instruction: systemInstruction,
      store: false,
    });
    const latencyMs = Date.now() - startTime;

    return res.json({
      agentRole: roleText,
      model: 'gemini-helium',
      latencyMs,
      output: interaction.output_text ?? 'No textual output returned.',
      provenance: 'live_gemini_interaction',
    });
  } catch (err) {
    return handleGeminiError(res, err);
  }
});

// Draft Intelligence evaluation endpoint (structured JSON)
app.post('/api/gemini/draft-evaluate', async (req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    return res.status(503).json({
      error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to evaluate drafts with Gemini.',
      code: 'MISSING_API_KEY',
    });
  }

  const { bluePicks, redPicks, blueBans, redBans, fearlessLocked, gameNumber, customInstructions } = req.body ?? {};
  const prompt = `Evaluate this League of Legends draft state (Game ${Number(gameNumber) || 1}, Fearless Draft rules):
Blue Picks: ${JSON.stringify(bluePicks ?? [])}
Red Picks: ${JSON.stringify(redPicks ?? [])}
Blue Bans: ${JSON.stringify(blueBans ?? [])}
Red Bans: ${JSON.stringify(redBans ?? [])}
Previously Locked (Fearless Pool): ${JSON.stringify(fearlessLocked ?? [])}

Return a concise, evidence-framed coaching evaluation distinguishing composition strengths, macro win conditions, counterplay risks, and recommended next picks/bans that respect the Fearless locked pool.`;

  try {
    const startTime = Date.now();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: `You are the Draft Management Agent for a pro LoL coaching desk. Return valid JSON matching the requested schema. Do not claim hidden official GRID data beyond what is provided.${typeof customInstructions === 'string' && customInstructions.trim() ? `\nCustom Instructions: ${customInstructions.trim().slice(0, 800)}` : ''}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            blueIdentity: { type: 'string' },
            redIdentity: { type: 'string' },
            bluePowerSpike: { type: 'string' },
            redPowerSpike: { type: 'string' },
            keyRisks: { type: 'array', items: { type: 'string' } },
            recommendedTargets: { type: 'array', items: { type: 'string' } },
            macroPlan: { type: 'string' },
            disclaimer: { type: 'string' },
          },
          required: ['blueIdentity', 'redIdentity', 'bluePowerSpike', 'redPowerSpike', 'keyRisks', 'recommendedTargets', 'macroPlan', 'disclaimer'],
        },
      },
    });
    const latencyMs = Date.now() - startTime;
    const raw = interaction.output_text?.trim() || '{}';
    const parsed = JSON.parse(raw);

    return res.json({
      evaluation: parsed,
      latencyMs,
      model: 'gemini-helium',
      provenance: 'live_gemini_structured_json',
    });
  } catch (err) {
    return handleGeminiError(res, err);
  }
});

// Cultural Intelligence Bridge (Qloo API if configured, transparent Gemini cultural reasoning fallback)
app.post('/api/gemini/qloo-bridge', async (req, res) => {
  const { entities, targetPlatform, customInstructions } = req.body ?? {};
  const cleanEntities = Array.isArray(entities)
    ? entities.filter((e): e is string => typeof e === 'string' && e.trim().length > 0).slice(0, 10)
    : [];

  if (cleanEntities.length === 0) {
    return res.status(400).json({ error: 'Provide at least one cultural entity (artist, film, city, or genre).' });
  }

  // If a real QLOO_API_KEY is present, inform cleanly that live Qloo proxy is available;
  // otherwise use Gemini structured cross-domain reasoning clearly labeled as non-Qloo.
  const qlooKey = process.env.QLOO_API_KEY;
  if (qlooKey) {
    try {
      const qlooResp = await fetch(
        `https://hackathon.api.qloo.com/v2/insights/?filter.type=urn:entity:place&signal.interests.entities=${encodeURIComponent(cleanEntities.join(','))}`,
        {
          headers: { 'x-api-key': qlooKey },
        }
      );
      if (qlooResp.ok) {
        const data = await qlooResp.json();
        return res.json({
          source: 'qloo_live_api',
          entities: cleanEntities,
          targetPlatform: targetPlatform || 'Meta XR + VS Platform',
          data,
        });
      }
    } catch {
      // Fall through cleanly to Gemini reasoning with honest provenance disclosure
    }
  }

  const ai = getGeminiClient();
  if (!ai) {
    return res.status(503).json({
      error: 'Neither QLOO_API_KEY nor GEMINI_API_KEY is configured in server secrets.',
      code: 'MISSING_API_KEY',
    });
  }

  try {
    const startTime = Date.now();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Cultural seed entities: ${cleanEntities.join(', ')}\nTarget platform: ${targetPlatform || 'Meta XR & VS Platform'}\nGenerate cross-domain conceptual recommendations (audio atmosphere, spatial XR scene motif, visual palette, developer UX theme) grounded conceptually in these tastes. Also compute 6 normalized cultural affinity weights (0-100) for a radar plot comparison. Note clearly in provenanceNote that live Qloo Taste Graph API is not currently bound because QLOO_API_KEY is unset.`,
      system_instruction: `You are the Cultural Intelligence Bridge module in LLM_AGENT_SUITE. Return JSON strictly matching the schema. Do not invent fake real-world street addresses or fake live Qloo API scores as measured telemetry.${typeof customInstructions === 'string' && customInstructions.trim() ? `\nCustom Instructions: ${customInstructions.trim().slice(0, 600)}` : ''}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            xrExperienceConcept: { type: 'string' },
            vsWorkspaceTheme: { type: 'string' },
            recommendations: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  domain: { type: 'string' },
                  title: { type: 'string' },
                  rationale: { type: 'string' },
                  platformFit: { type: 'string' },
                },
                required: ['domain', 'title', 'rationale', 'platformFit'],
              },
            },
            affinityMetrics: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  axis: { type: 'string' },
                  userScore: { type: 'number' },
                  metaXrFit: { type: 'number' },
                  vsPlatformFit: { type: 'number' },
                },
                required: ['axis', 'userScore', 'metaXrFit', 'vsPlatformFit'],
              },
            },
            provenanceNote: { type: 'string' },
          },
          required: ['xrExperienceConcept', 'vsWorkspaceTheme', 'recommendations', 'affinityMetrics', 'provenanceNote'],
        },
      },
    });
    const latencyMs = Date.now() - startTime;
    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');

    return res.json({
      source: 'gemini_cultural_reasoning',
      model: 'gemini-helium',
      latencyMs,
      entities: cleanEntities,
      targetPlatform: targetPlatform || 'Meta XR + VS Platform',
      result: parsed,
    });
  } catch (err) {
    return handleGeminiError(res, err);
  }
});

// VS Platform developer assistance endpoint
app.post('/api/gemini/vs-assist', async (req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    return res.status(503).json({
      error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to run VS Platform code assistance.',
      code: 'MISSING_API_KEY',
    });
  }

  const { taskType, codeSnippet, question, customInstructions } = req.body ?? {};
  if (!question || typeof question !== 'string' || !question.trim()) {
    return res.status(400).json({ error: 'Please describe your development task or question.' });
  }

  try {
    const startTime = Date.now();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Task: ${String(taskType || 'Code Review & Debugging').slice(0, 80)}\nQuestion: ${question.trim().slice(0, 2000)}\n${codeSnippet ? `\nCode:\n\`\`\`\n${String(codeSnippet).slice(0, 4000)}\n\`\`\`` : ''}`,
      system_instruction: `You are a senior TypeScript/React/C#/Three.js assistant embedded inside the LLM_AGENT_SUITE VS Platform & JetBrains Air/Junie workbench. Provide crisp, production-safe guidance, concrete diffs/checks, and note where human review is required.${typeof customInstructions === 'string' && customInstructions.trim() ? `\nCustom Instructions: ${customInstructions.trim().slice(0, 800)}` : ''}`,
      store: false,
    });

    return res.json({
      output: interaction.output_text ?? 'No output returned.',
      latencyMs: Date.now() - startTime,
      model: 'gemini-helium',
      provenance: 'live_gemini_interaction',
    });
  } catch (err) {
    return handleGeminiError(res, err);
  }
});

// Simulated global AI infrastructure node polling (clearly flagged simulated: true)
const BASE_NODES = [
  { id: 'eu-frankfurt', name: 'Frankfurt Hub', provider: 'Nebius EU', region: 'Europe Central', lat: 50.1109, lng: 8.6821, baseLatency: 18, availability: 99.98, utilization: 62 },
  { id: 'eu-helsinki', name: 'Mäntsälä Compute', provider: 'Nebius EU', region: 'Europe North', lat: 60.6358, lng: 25.3186, baseLatency: 29, availability: 99.99, utilization: 74 },
  { id: 'eu-paris', name: 'Paris Edge', provider: 'Mistral / EU', region: 'Europe West', lat: 48.8566, lng: 2.3522, baseLatency: 22, availability: 99.95, utilization: 58 },
  { id: 'eu-brussels', name: 'Brussels Core', provider: 'EU Civic Cloud', region: 'Europe West', lat: 50.8503, lng: 4.3517, baseLatency: 19, availability: 99.97, utilization: 49 },
  { id: 'eu-athens', name: 'Athens Edge', provider: 'SE Europe Relay', region: 'Europe South', lat: 37.9838, lng: 23.7275, baseLatency: 34, availability: 99.93, utilization: 41 },
  { id: 'uk-london', name: 'London Gateway', provider: 'Google Cloud', region: 'Europe West', lat: 51.5072, lng: -0.1276, baseLatency: 21, availability: 99.96, utilization: 66 },
  { id: 'us-losangeles', name: 'Los Angeles LCS', provider: 'Cloud9 West', region: 'NA West', lat: 34.0522, lng: -118.2437, baseLatency: 46, availability: 99.94, utilization: 71 },
  { id: 'us-ashburn', name: 'Virginia East', provider: 'Anthropic / Cloud', region: 'NA East', lat: 39.0438, lng: -77.4874, baseLatency: 38, availability: 99.98, utilization: 78 },
  { id: 'ap-seoul', name: 'Seoul LCK Node', provider: 'APAC Esports', region: 'Asia East', lat: 37.5665, lng: 126.978, baseLatency: 84, availability: 99.96, utilization: 81 },
  { id: 'ap-tokyo', name: 'Tokyo Edge', provider: 'Google Cloud', region: 'Asia East', lat: 35.6762, lng: 139.6503, baseLatency: 79, availability: 99.97, utilization: 69 },
];

app.get('/api/nodes/status', (_req, res) => {
  const tick = Date.now() / 4000;
  const nodes = BASE_NODES.map((node, i) => {
    const jitter = Math.sin(tick + i * 1.37) * 5 + (Math.random() - 0.5) * 3;
    const utilJitter = Math.cos(tick * 0.7 + i) * 6;
    const latencyMs = Math.max(8, Math.round(node.baseLatency + jitter));
    const utilization = Math.min(96, Math.max(18, Math.round(node.utilization + utilJitter)));
    const status = latencyMs > 95 ? 'degraded' : utilization > 88 ? 'busy' : 'operational';
    return {
      ...node,
      latencyMs,
      utilization,
      status,
      activeModels: i % 2 === 0 ? ['gemini-helium', 'tensorrt-fp8'] : ['claude-adapter', 'nebius-qwen'],
    };
  });

  res.json({
    simulated: true,
    disclosure: 'Simulated fetch-polling telemetry for architecture demonstration.',
    polledAt: new Date().toISOString(),
    nodes,
  });
});

app.get('/api/nebius/telemetry', (_req, res) => {
  const now = Date.now();
  const points = Array.from({ length: 16 }, (_, idx) => {
    const offsetMin = (15 - idx) * 5;
    const ts = new Date(now - offsetMin * 60_000);
    const label = `${String(ts.getHours()).padStart(2, '0')}:${String(ts.getMinutes()).padStart(2, '0')}`;
    const wave = Math.sin(now / 15000 + idx * 0.55);
    const inputTokensK = Math.round(142 + wave * 28 + idx * 2.1);
    const outputTokensK = Math.round(68 + Math.cos(now / 18000 + idx * 0.48) * 14 + idx * 1.2);
    const ttftMs = Math.round(148 + Math.sin(idx * 0.7 + now / 20000) * 24);
    const p95LatencyMs = Math.round(410 + Math.cos(idx * 0.6 + now / 22000) * 58);
    const quotaPct = Math.min(92, Math.max(24, Math.round(48 + idx * 1.35 + wave * 4)));
    return {
      time: label,
      inputTokensK,
      outputTokensK,
      totalTokensK: inputTokensK + outputTokensK,
      ttftMs,
      p95LatencyMs,
      quotaPct,
    };
  });

  res.json({
    simulated: true,
    disclosure: 'Simulated Nebius Token Factory metrics for dashboard verification.',
    polledAt: new Date().toISOString(),
    monthlyQuotaTokensM: 250,
    usedQuotaTokensM: 146.4,
    points,
  });
});

// GRID Esports Data Ingestion Pipeline routes
app.get('/api/grid/status', (_req, res) => {
  const store = loadGridHistory();
  const provenanceBreakdown: Record<GridDataProvenance, number> = {
    grid_live: 0,
    validated_import: 0,
    illustrative_sample: 0,
  };
  for (const m of store.matches) {
    if (m.provenance === 'grid_live' || m.provenance === 'validated_import' || m.provenance === 'illustrative_sample') {
      provenanceBreakdown[m.provenance]++;
    }
  }
  res.json({
    gridConfigured: isGridConfigured(),
    storedMatches: store.matches.length,
    updatedAt: store.updatedAt,
    provenanceBreakdown,
  });
});

app.get('/api/grid/history', (_req, res) => {
  const store = loadGridHistory();
  res.json({
    matches: store.matches,
    aggregates: computeGridAggregates(store.matches),
    updatedAt: store.updatedAt,
    gridConfigured: isGridConfigured(),
  });
});

app.post('/api/grid/ingest/live', async (req, res) => {
  const seriesId = typeof req.body?.seriesId === 'string' ? req.body.seriesId.trim() : '';
  const result = await fetchGridSeriesMatches(seriesId);
  if (!result.ok) {
    const status =
      result.code === 'MISSING_GRID_API_KEY' ? 503 :
      result.code === 'INVALID_SERIES_ID' ? 400 :
      result.code === 'VALIDATION_ERROR' ? 422 : 502;
    return res.status(status).json({
      error: result.error,
      code: result.code,
      validationErrors: result.validationErrors,
    });
  }

  const saved = upsertGridMatches(result.matches);
  const store = loadGridHistory();
  return res.status(201).json({
    ingested: result.matches.length,
    added: saved.added,
    updated: saved.updated,
    sourceUrl: result.sourceUrl,
    matches: store.matches,
    aggregates: computeGridAggregates(store.matches),
    updatedAt: store.updatedAt,
  });
});

app.post('/api/grid/ingest/payload', (req, res) => {
  const body = req.body;
  const rawItems: unknown[] = Array.isArray(body?.matches)
    ? body.matches
    : body && typeof body === 'object' && !Array.isArray(body)
      ? [body]
      : [];

  if (rawItems.length === 0) {
    return res.status(400).json({
      error: 'Provide a single match JSON object or a non-empty { "matches": [...] } array.',
      errors: ['Empty or invalid request body.'],
    });
  }
  if (rawItems.length > 50) {
    return res.status(400).json({
      error: 'Maximum 50 match records allowed per ingestion batch.',
      errors: ['Batch exceeds 50-record limit.'],
    });
  }

  const validRecords: GridMatchRecord[] = [];
  const errors: string[] = [];

  rawItems.forEach((item, idx) => {
    const validation = validateGridMatchPayload(item, 'validated_import');
    if (!validation.ok || !validation.data) {
      const prefix = rawItems.length > 1 ? `matches[${idx}]: ` : '';
      validation.errors.forEach((err) => errors.push(`${prefix}${err}`));
    } else {
      // Server enforces provenance so manual JSON imports cannot spoof live GRID status
      validRecords.push({
        ...validation.data,
        provenance: 'validated_import',
      });
    }
  });

  if (errors.length > 0) {
    return res.status(400).json({
      error: `Payload validation failed with ${errors.length} issue${errors.length === 1 ? '' : 's'}. No records were saved.`,
      errors,
    });
  }

  const saved = upsertGridMatches(validRecords);
  const store = loadGridHistory();
  return res.status(201).json({
    ingested: validRecords.length,
    added: saved.added,
    updated: saved.updated,
    matches: store.matches,
    aggregates: computeGridAggregates(store.matches),
    updatedAt: store.updatedAt,
  });
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LLM_AGENT_SUITE server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
