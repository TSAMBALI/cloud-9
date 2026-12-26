import React, { useRef, useState } from 'react';
import { Mic, MicOff, Send, Loader2, ShieldAlert, Compass, MessageSquare } from 'lucide-react';
import { AGENT_PROFILES } from '../data/suiteData';
import type { CulturalBridgeResult } from '../types';

interface MultiAgentConsoleProps {
  customInstructions: string;
}

interface AgentResponseRecord {
  id: string;
  agentName: string;
  prompt: string;
  output: string;
  latencyMs: number;
  model: string;
  timestamp: string;
}

export const MultiAgentConsole: React.FC<MultiAgentConsoleProps> = ({ customInstructions }) => {
  const [activeTab, setActiveTab] = useState<'agents' | 'qloo'>('agents');
  const [selectedAgentId, setSelectedAgentId] = useState(AGENT_PROFILES[0].id);
  const [prompt, setPrompt] = useState(AGENT_PROFILES[0].samplePrompt);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<AgentResponseRecord[]>([]);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  // Qloo / Cultural Bridge state
  const [entitiesInput, setEntitiesInput] = useState('Beethoven, Blade Runner 2049, Brussels Grand Place, Minimalist Nordic Architecture');
  const [targetPlatform, setTargetPlatform] = useState<'Meta XR' | 'VS Platform' | 'Meta XR + VS Platform'>('Meta XR + VS Platform');
  const [qlooLoading, setQlooLoading] = useState(false);
  const [qlooError, setQlooError] = useState<string | null>(null);
  const [qlooSource, setQlooSource] = useState<string | null>(null);
  const [qlooResult, setQlooResult] = useState<CulturalBridgeResult | null>(null);

  const selectedAgent = AGENT_PROFILES.find((a) => a.id === selectedAgentId) ?? AGENT_PROFILES[0];

  const handleSelectAgent = (id: string) => {
    setSelectedAgentId(id);
    const agent = AGENT_PROFILES.find((a) => a.id === id);
    if (agent) setPrompt(agent.samplePrompt);
    setError(null);
  };

  const handleRunAgent = async () => {
    if (!prompt.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/gemini/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentRole: selectedAgent.name,
          prompt,
          contextSummary: `Selected agent scope: ${selectedAgent.scope}. Custom instructions active: ${customInstructions ? 'Yes' : 'No'}.`,
          customInstructions,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Agent request failed.');
      } else {
        setHistory((prev) => [
          {
            id: `${Date.now()}`,
            agentName: data.agentRole,
            prompt: prompt.trim(),
            output: data.output,
            latencyMs: data.latencyMs,
            model: data.model,
            timestamp: new Date().toLocaleTimeString(),
          },
          ...prev,
        ]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error calling multi-agent console.');
    } finally {
      setLoading(false);
    }
  };

  const toggleVoiceDictation = () => {
    const win = window as unknown as Record<string, unknown>;
    const SpeechRecognitionCtor = (win.SpeechRecognition || win.webkitSpeechRecognition) as
      | (new () => {
          lang: string;
          interimResults: boolean;
          onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
          onerror: () => void;
          onend: () => void;
          start: () => void;
          stop: () => void;
        })
      | undefined;

    if (!SpeechRecognitionCtor) {
      setError('Browser Speech Recognition is unavailable in this browser. Type your prompt directly or configure a Gemini Live API WebSocket bridge on a paid tier.');
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) {
          setPrompt((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
        }
      };
      recognition.onerror = () => setListening(false);
      recognition.onend = () => setListening(false);
      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      setError('Unable to start microphone dictation.');
    }
  };

  const handleRunCulturalBridge = async () => {
    const entities = entitiesInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (entities.length === 0) {
      setQlooError('Enter at least one cultural entity separated by commas.');
      return;
    }
    setQlooLoading(true);
    setQlooError(null);
    try {
      const res = await fetch('/api/gemini/qloo-bridge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entities,
          targetPlatform,
          customInstructions,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setQlooError(data.error || 'Cultural bridge request failed.');
      } else {
        setQlooSource(data.source);
        setQlooResult(data.result ?? null);
      }
    } catch (err) {
      setQlooError(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setQlooLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between border-b border-slate-800 pb-6">
        <div>
          <p className="text-xs font-medium text-sky-400">Model-Independent Orchestration</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-50">
            Multi-Agent Intelligence Console
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Dispatch bounded reasoning prompts to seven specialist agents powered server-side by Gemini, or run the Qloo-ready Cultural Intelligence Bridge for Meta XR and VS Platform workflows.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#111827] border border-slate-800 rounded-md self-start lg:self-auto">
          <button
            onClick={() => setActiveTab('agents')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'agents' ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:text-slate-50'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Specialist Agents
          </button>
          <button
            onClick={() => setActiveTab('qloo')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'qloo' ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:text-slate-50'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            Qloo Cultural Bridge
          </button>
        </div>
      </div>

      {activeTab === 'agents' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-2">
            <div className="text-xs font-medium text-slate-400 px-1 mb-2">7 Specialist Agents</div>
            {AGENT_PROFILES.map((agent) => {
              const active = agent.id === selectedAgentId;
              return (
                <button
                  key={agent.id}
                  onClick={() => handleSelectAgent(agent.id)}
                  className={`w-full text-left p-3.5 rounded-lg border transition-colors ${
                    active
                      ? 'bg-[#172033] border-sky-400/50 text-slate-50'
                      : 'bg-[#111827] border-slate-800 text-slate-300 hover:border-slate-700 hover:text-slate-100'
                  }`}
                >
                  <div className="text-sm font-medium">{agent.name}</div>
                  <div className="mt-1 text-xs text-slate-400 line-clamp-2">{agent.role}</div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 space-y-5">
            <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-4">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between border-b border-slate-800 pb-3">
                <h2 className="text-base font-semibold text-slate-100">{selectedAgent.name}</h2>
                <span className="text-xs text-slate-400">{selectedAgent.permissionLevel}</span>
              </div>
              <div className="text-xs text-slate-400">
                Adapter: <span className="text-slate-200">{selectedAgent.modelAdapter}</span> · Scope: <span className="text-slate-200">{selectedAgent.scope}</span>
              </div>

              <textarea
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ask the specialist agent to analyze match patterns, draft trades, or audit report claims..."
                className="w-full p-3 text-sm bg-[#0B0F17] border border-slate-700 rounded-md text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-400 resize-y"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    onClick={toggleVoiceDictation}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      listening
                        ? 'border-rose-500 bg-rose-500/15 text-rose-200'
                        : 'border-slate-700 bg-[#0B0F17] text-slate-300 hover:text-slate-100'
                    }`}
                  >
                    {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    {listening ? 'Stop Voice' : 'Voice Dictate'}
                  </button>
                  <span className="text-xs text-slate-500">
                    Browser speech input; full Gemini Live bidirectional PCM requires paid key bridge.
                  </span>
                </div>

                <button
                  onClick={handleRunAgent}
                  disabled={loading || !prompt.trim()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-950 bg-sky-400 hover:bg-sky-300 disabled:bg-slate-700 disabled:text-slate-400 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  {loading ? 'Running...' : 'Run Agent'}
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2.5 p-4 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200">
                <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-4">
              {history.length === 0 ? (
                <div className="bg-[#111827] border border-dashed border-slate-800 rounded-lg p-8 text-center text-sm text-slate-400">
                  No agent runs yet in this session. Select a specialist agent and click <span className="text-slate-200 font-medium">Run Agent</span> to generate evidence-bounded output.
                </div>
              ) : (
                history.map((item) => (
                  <div key={item.id} className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800 pb-2.5">
                      <span className="text-sm font-semibold text-sky-400">{item.agentName}</span>
                      <span className="text-xs font-mono tabular-nums text-slate-500">
                        {item.model} · {item.latencyMs}ms · {item.timestamp}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 italic">Prompt: {item.prompt}</p>
                    <div className="text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">{item.output}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="bg-[#111827] border border-slate-800 rounded-lg p-6 space-y-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between border-b border-slate-800 pb-3">
              <h2 className="text-base font-semibold text-slate-100">Cultural Intelligence Bridge (Qloo API + Gemini)</h2>
              <span className="text-xs text-slate-400">Cross-domain taste mapping for Meta XR &amp; VS Platform</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-8">
                <label className="block text-xs text-slate-400 mb-1.5">Favorite cultural entities (comma-separated)</label>
                <input
                  type="text"
                  value={entitiesInput}
                  onChange={(e) => setEntitiesInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0B0F17] border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:border-sky-400"
                />
              </div>
              <div className="md:col-span-4">
                <label className="block text-xs text-slate-400 mb-1.5">Target Platform</label>
                <select
                  value={targetPlatform}
                  onChange={(e) => setTargetPlatform(e.target.value as 'Meta XR' | 'VS Platform' | 'Meta XR + VS Platform')}
                  className="w-full px-3 py-2 text-sm bg-[#0B0F17] border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:border-sky-400"
                >
                  <option value="Meta XR + VS Platform">Meta XR + VS Platform</option>
                  <option value="Meta XR">Meta XR Spatial Scene</option>
                  <option value="VS Platform">VS Platform IDE Theme</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Uses the server-side Qloo API when <code className="text-slate-300">QLOO_API_KEY</code> is set; otherwise runs transparent Gemini structured reasoning with clear provenance labeling.
              </p>
              <button
                onClick={handleRunCulturalBridge}
                disabled={qlooLoading}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-950 bg-sky-400 hover:bg-sky-300 disabled:bg-slate-700 disabled:text-slate-400 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                {qlooLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Compass className="w-3.5 h-3.5" />}
                {qlooLoading ? 'Synthesizing...' : 'Generate Cross-Domain Profile'}
              </button>
            </div>
          </div>

          {qlooError && (
            <div className="flex items-start gap-2.5 p-4 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200">
              <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{qlooError}</span>
            </div>
          )}

          {qlooResult && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
                  <div className="text-xs font-medium text-sky-400 mb-1">Meta XR Experience Concept</div>
                  <p className="text-sm text-slate-200 leading-relaxed">{qlooResult.xrExperienceConcept}</p>
                </div>
                <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
                  <div className="text-xs font-medium text-emerald-400 mb-1">VS Platform Workspace Theme</div>
                  <p className="text-sm text-slate-200 leading-relaxed">{qlooResult.vsWorkspaceTheme}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {qlooResult.recommendations.map((rec, i) => (
                  <div key={i} className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-1.5">
                    <div className="text-xs text-slate-400">{rec.domain} · {rec.platformFit}</div>
                    <div className="text-base font-semibold text-slate-100">{rec.title}</div>
                    <p className="text-sm text-slate-300">{rec.rationale}</p>
                  </div>
                ))}
              </div>

              <p className="text-xs text-amber-300/90">
                Provenance ({qlooSource}): {qlooResult.provenanceNote}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
