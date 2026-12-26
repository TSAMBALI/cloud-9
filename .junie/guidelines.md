# Junie AI Coding Agent Guidelines — LLM_AGENT_SUITE (Category 2)

**Project:** Cloud9 × JetBrains — Sky's The Limit Hackathon 2026  
**Category:** Category 2 — League of Legends Macro Scouting & Draft Management System  
**Founder & Lead:** Arie-Ariadne Dewatson  
**IDE Environment:** JetBrains WebStorm / IntelliJ IDEA / JetBrains Air / Junie

## 1. Architecture & Directory Structure

- `server.ts` — Express full-stack server mounting Vite middleware in dev, serving Gemini API endpoints and GRID data ingestion routes.
- `server/grid/` — Modular GRID esports data ingestion pipeline:
  - `types.ts` — Normalized LoL match, objective timeline, and scouting aggregate types.
  - `validator.ts` — Strict deterministic payload validation (no silent coercion).
  - `client.ts` — Server-side GRID API client using `process.env.GRID_API_KEY` with host allowlist and timeouts.
  - `store.ts` — Confined local JSON historical match repository (`data/grid_history.json`).
- `src/components/AnalyticsStudio.tsx` — Macro scouting dashboard, objective timeline, GRID ingestion panel, CSV & formatted PDF report exporter.
- `src/components/DraftStudio.tsx` — Bo3 Fearless Draft organizer with locked series champion pool, customizable pick/ban countdown timer, composition radar, and Gemini evaluation.
- `src/components/MultiAgentConsole.tsx` — 7 specialist coaching agents + Qloo Cultural Bridge.
- `src/components/CapabilityCatalogue.tsx` — Extensible 10,000-capability roadmap browser with persistent favourites.
- `src/components/MetaXRStudio.tsx` — Interactive Three.js 3D European town map, heartbeat-synced EU flag, Web Audio anthem, weather, and Omniverse OpenUSD export.
- `src/components/GeoMapDashboard.tsx` — Google Maps Platform dashboard, 3D cultural affinity radar, and node latency monitor.

## 2. Engineering Rules for Junie

1. **Secrets & Trust Boundaries:** Never hardcode `GEMINI_API_KEY`, `GRID_API_KEY`, or `QLOO_API_KEY`. Keep private credentials strictly server-side in `process.env`.
2. **Deterministic Validation First:** Validate all external GRID payloads in `server/grid/validator.ts` before writing to historical storage or displaying statistics.
3. **Truthful Provenance:** Always distinguish `grid_live` ingested records, `validated_import` validated JSON imports, and `illustrative_sample` benchmark data. Never present simulated outputs as live tournament data.
4. **TypeScript & React Safety:** Use strict TypeScript (`npm run lint` / `tsc --noEmit`). Avoid `any`, avoid `dangerouslySetInnerHTML`, and verify builds with `npm run build`.
5. **Human-in-the-Loop Coaching:** AI evaluations (draft recommendations, scouting summaries) are advisory only; the human coach confirms every consequential decision.
6. **Fearless Draft Integrity:** Champions picked in earlier games of a series MUST remain locked out for subsequent games when Fearless mode is active.

## 3. Verification Commands

- Type-check: `npm run lint`
- Production build: `npm run build`
- Start dev server: `npm run dev`
