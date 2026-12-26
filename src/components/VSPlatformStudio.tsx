import React, { useState } from 'react';
import { Code2, CheckSquare, Square, Loader2, ShieldAlert, Play, FolderTree, Copy, Check } from 'lucide-react';

interface VSPlatformStudioProps {
  customInstructions: string;
}

const DEFAULT_SNIPPET = `export function calculateGoldDiff15(blueGold: number, redGold: number): number {
  if (!Number.isFinite(blueGold) || !Number.isFinite(redGold)) {
    throw new Error('Invalid telemetry values');
  }
  return Math.round(blueGold - redGold);
}`;

const INITIAL_CHECKLIST = [
  { id: 'c1', label: 'Category 2 selected: LoL Macro Scouting & Draft Management System', done: true },
  { id: 'c2', label: 'Open-source license file (LICENSE) added at repository root', done: true },
  { id: 'c3', label: 'JetBrains IDE & Junie workspace configured (.idea/ and .junie/)', done: true },
  { id: 'c4', label: 'GRID ingestion pipeline & deterministic validator wired (/api/grid/*)', done: true },
  { id: 'c5', label: 'Public GitHub repository & working deployment link verified', done: false },
  { id: 'c6', label: '3-minute public demo video recorded showing live Draft & Analytics flow', done: false },
  { id: 'c7', label: 'All API keys stored strictly server-side with .env.example template', done: true },
];

const WORKSPACE_TREE = `LLM_AGENT_SUITE/
├── .idea/
│   ├── llm-agent-suite.iml
│   ├── misc.xml
│   ├── modules.xml
│   └── runConfigurations/Dev_Server.xml
├── .junie/
│   ├── config.json          # Project entrypoints & safety policies
│   └── guidelines.md        # Architecture & review rules for Junie
├── docs/
│   └── JETBRAINS_JUNIE_WORKSPACE.md
├── server/
│   └── grid/
│       ├── types.ts         # Match, objective timeline & aggregate schemas
│       ├── validator.ts     # Strict deterministic payload validation
│       ├── client.ts        # HTTPS allowlisted GRID GraphQL connector
│       └── store.ts         # Path-confined JSON history repository
├── src/components/
│   ├── AnalyticsStudio.tsx  # Macro charts, timeline, GRID panel & PDF export
│   ├── DraftStudio.tsx      # Bo3 Fearless Draft + pick/ban countdown timer
│   └── VSPlatformStudio.tsx # Code assistant & JetBrains workspace explorer
├── LICENSE                  # MIT License (2026)
└── server.ts                # Express + Vite middleware & API endpoints`;

const JUNIE_PROMPTS = [
  {
    id: 'jp1',
    title: 'Extend GRID Live Series State Mapper',
    prompt:
      'Following .junie/guidelines.md, extend server/grid/client.ts to map official GRID Live Series State objective events into ObjectiveEvent[] records, validate every item with validateObjectiveEvent(), and keep GRID_API_KEY strictly server-side.',
  },
  {
    id: 'jp2',
    title: 'Add Fearless Draft Unit Tests',
    prompt:
      'Create deterministic unit tests verifying that champions picked in Game 1 remain locked in Game 2 and Game 3 when Fearless mode is active, and verify that pick/ban phase countdown timers fall back to the active side reserve bank before expiring.',
  },
  {
    id: 'jp3',
    title: 'Audit PDF Scouting Report Output',
    prompt:
      'Review AnalyticsStudio.tsx handleExportPdf() to confirm provenance labels (grid_live, validated_import, illustrative_sample) appear on every match row and verify long objective timelines paginate cleanly without clipping.',
  },
];

export const VSPlatformStudio: React.FC<VSPlatformStudioProps> = ({ customInstructions }) => {
  const [taskType, setTaskType] = useState('Code Review & Refactoring');
  const [question, setQuestion] = useState(
    'Review this TypeScript utility for edge cases and suggest a safe Fearless Draft unit test strategy for WebStorm/Junie.'
  );
  const [codeSnippet, setCodeSnippet] = useState(DEFAULT_SNIPPET);
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState<string | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checklist, setChecklist] = useState(INITIAL_CHECKLIST);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const runAssistant = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/gemini/vs-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskType,
          question,
          codeSnippet,
          customInstructions,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to run developer assistant.');
      } else {
        setOutput(data.output);
        setLatencyMs(data.latencyMs);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error calling VS assistant.');
    } finally {
      setLoading(false);
    }
  };

  const toggleItem = (id: string) => {
    setChecklist((prev) => prev.map((c) => (c.id === id ? { ...c, done: !c.done } : c)));
  };

  const copyPrompt = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const completed = checklist.filter((c) => c.done).length;

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-800 pb-6">
        <p className="text-xs font-medium text-sky-400">Developer Ergonomics · VS Platform &amp; JetBrains</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-50">
          VS Platform &amp; JetBrains Air Workbench
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-400">
          Integrated code review, debugging assistance, repository workspace config for WebStorm / IntelliJ IDEA / JetBrains Air, and task prompts aligned with AI Coding Agent Junie.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Code2 className="w-4 h-4 text-sky-400" />
              <span>Code &amp; Architecture Assistant</span>
            </div>
            <select
              value={taskType}
              onChange={(e) => setTaskType(e.target.value)}
              className="px-3 py-1.5 text-xs bg-[#0B0F17] border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:border-sky-400"
            >
              <option>Code Review &amp; Refactoring</option>
              <option>Debugging &amp; Root Cause</option>
              <option>Unit Test Generation</option>
              <option>JetBrains Junie Task Prompt</option>
              <option>OpenUSD / Three.js Optimization</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Engineering question</label>
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#0B0F17] border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:border-sky-400"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Source snippet (TypeScript / C# / GLSL / JSON)</label>
            <textarea
              rows={8}
              value={codeSnippet}
              onChange={(e) => setCodeSnippet(e.target.value)}
              className="w-full p-3 text-xs font-mono bg-[#0B0F17] border border-slate-700 rounded-md text-emerald-200 focus:outline-none focus:border-sky-400"
            />
          </div>

          <div className="flex justify-end">
            <button
              onClick={runAssistant}
              disabled={loading || !question.trim()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-950 bg-sky-400 hover:bg-sky-300 disabled:bg-slate-700 disabled:text-slate-400 rounded-md transition-colors"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              {loading ? 'Analyzing...' : 'Run Code Review'}
            </button>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 p-4 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200">
              <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {output && (
            <div className="mt-2 p-4 rounded-md bg-[#0B0F17] border border-slate-800 space-y-2">
              <div className="flex items-baseline justify-between text-xs text-slate-500">
                <span>Live Gemini Review · Human verification required</span>
                {latencyMs !== null && <span className="font-mono tabular-nums">{latencyMs}ms</span>}
              </div>
              <pre className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed font-sans">{output}</pre>
            </div>
          )}
        </div>

        <div className="xl:col-span-4 bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-4">
          <div className="flex items-baseline justify-between border-b border-slate-800 pb-3">
            <h2 className="text-base font-semibold text-slate-100">Submission Readiness</h2>
            <span className="text-xs font-mono tabular-nums text-sky-400">
              {completed}/{checklist.length}
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Track official Cloud9 × JetBrains Hackathon 2026 requirements strictly against actual artifacts.
          </p>
          <div className="space-y-2.5">
            {checklist.map((item) => (
              <button
                key={item.id}
                onClick={() => toggleItem(item.id)}
                className="w-full flex items-start gap-2.5 text-left p-2.5 rounded-md bg-[#0B0F17] border border-slate-800 hover:border-slate-700 transition-colors"
              >
                {item.done ? (
                  <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <Square className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                )}
                <span className={`text-xs leading-relaxed ${item.done ? 'text-slate-400 line-through' : 'text-slate-200'}`}>
                  {item.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* JetBrains IDE & Junie Workspace Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-6 bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <FolderTree className="w-4 h-4 text-sky-400" />
              <span>JetBrains &amp; .junie Workspace Layout</span>
            </div>
            <span className="text-xs font-mono text-slate-500">WebStorm / Air</span>
          </div>
          <pre className="p-3.5 rounded-md bg-[#0B0F17] border border-slate-800 text-xs font-mono text-slate-300 overflow-x-auto leading-relaxed">
            {WORKSPACE_TREE}
          </pre>
          <p className="text-xs text-slate-400">
            Includes run configuration <span className="font-mono text-slate-300">.idea/runConfigurations/Dev_Server.xml</span>, agent policy manifest <span className="font-mono text-slate-300">.junie/config.json</span>, and root MIT <span className="font-mono text-slate-300">LICENSE</span>.
          </p>
        </div>

        <div className="xl:col-span-6 bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-3">
          <div className="border-b border-slate-800 pb-3">
            <h2 className="text-sm font-semibold text-slate-100">Junie Starter Task Prompts</h2>
            <p className="text-xs text-slate-400 mt-0.5">Copy ready-to-run prompts aligned with .junie/guidelines.md</p>
          </div>
          <div className="space-y-3">
            {JUNIE_PROMPTS.map((jp) => (
              <div key={jp.id} className="p-3 rounded-md bg-[#0B0F17] border border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-200">{jp.title}</span>
                  <button
                    onClick={() => copyPrompt(jp.id, jp.prompt)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-slate-300 hover:text-slate-50 bg-slate-800/80 rounded transition-colors shrink-0"
                  >
                    {copiedId === jp.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    {copiedId === jp.id ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">{jp.prompt}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
