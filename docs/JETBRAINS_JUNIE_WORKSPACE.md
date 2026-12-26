# JetBrains IDE & AI Coding Agent Junie Workspace Setup

This workspace is pre-configured for **JetBrains WebStorm / IntelliJ IDEA**, **JetBrains Air**, and **AI Coding Agent Junie** targeting the **Cloud9 × JetBrains: Sky's The Limit Hackathon 2026 — Category 2 (LoL Macro Scouting & Draft Management System)**.

## Initial Directory Structure

```text
.
├── .idea/                         # JetBrains IDE project & run configurations
│   ├── llm-agent-suite.iml        # Web module exclusions (dist, node_modules)
│   ├── misc.xml                   # ES/JS project settings
│   ├── modules.xml                # Module registry
│   └── runConfigurations/
│       └── Dev_Server.xml         # One-click "LLM_AGENT_SUITE Dev Server"
├── .junie/                        # AI Coding Agent Junie configuration
│   ├── config.json                # Entrypoints, verification scripts & policies
│   └── guidelines.md              # Architecture & safety rules for Junie
├── data/
│   └── grid_history.json          # Persisted validated match records (auto-created)
├── server/
│   └── grid/                      # Official GRID esports data ingestion pipeline
│       ├── types.ts               # Normalized LoL series & objective schemas
│       ├── validator.ts           # Deterministic payload validator
│       ├── client.ts              # Server-side GRID API client (GRID_API_KEY)
│       └── store.ts               # Confined JSON historical stats repository
├── src/
│   ├── components/
│   │   ├── AnalyticsStudio.tsx    # Macro scouting, objective timeline, PDF export & GRID sync
│   │   ├── DraftStudio.tsx        # Bo3 Fearless Draft + customizable pick/ban timer
│   │   └── VSPlatformStudio.tsx   # JetBrains Air / Junie workbench & checklist
│   ├── data/suiteData.ts          # Champions, illustrative samples & 10k roadmap
│   └── App.tsx                    # Suite console navigation shell
├── server.ts                      # Express API + Vite dev server
├── LICENSE                        # MIT open-source license
└── .env.example                   # Environment variable placeholders (no secrets)
```

## Working with JetBrains Air & Junie

1. Open the repository root directly in **WebStorm** or **IntelliJ IDEA**.
2. Select the **LLM_AGENT_SUITE Dev Server** run configuration in the top toolbar to launch on port 3000.
3. Open **Junie** (or **JetBrains Air**); it automatically reads `.junie/guidelines.md` for architecture conventions, GRID payload validation rules, and safety boundaries.
4. Set `GEMINI_API_KEY` (and optionally `GRID_API_KEY` for live GRID series ingestion) in your local environment or AI Studio Secrets panel.
5. Verify changes with `npm run lint` and `npm run build` before committing.

## Suggested Junie Boilerplate Prompts

- *"Add unit tests for `server/grid/validator.ts` covering negative gold deltas, invalid objective timestamps, and duplicate match IDs."*
- *"Extend `src/components/AnalyticsStudio.tsx` PDF export to include Blue vs Red side objective win-rate splits."*
- *"Implement a reusable Fearless Draft template export/import button in `src/components/DraftStudio.tsx`."*
