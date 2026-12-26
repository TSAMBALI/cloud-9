import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { RefreshCw, Activity } from 'lucide-react';

interface NebiusPoint {
  time: string;
  inputTokensK: number;
  outputTokensK: number;
  totalTokensK: number;
  ttftMs: number;
  p95LatencyMs: number;
  quotaPct: number;
}

export const NebiusTokenFactory: React.FC = () => {
  const [points, setPoints] = useState<NebiusPoint[]>([]);
  const [usedM, setUsedM] = useState(146.4);
  const [quotaM, setQuotaM] = useState(250);
  const [polledAt, setPolledAt] = useState('');
  const [livePolling, setLivePolling] = useState(true);

  const loadTelemetry = async () => {
    try {
      const res = await fetch('/api/nebius/telemetry');
      if (!res.ok) return;
      const data = await res.json();
      setPoints(data.points ?? []);
      setUsedM(data.usedQuotaTokensM ?? 146.4);
      setQuotaM(data.monthlyQuotaTokensM ?? 250);
      setPolledAt(new Date(data.polledAt).toLocaleTimeString());
    } catch {
      // Keep last known series
    }
  };

  useEffect(() => {
    loadTelemetry();
    if (!livePolling) return;
    const id = window.setInterval(loadTelemetry, 5000);
    return () => window.clearInterval(id);
  }, [livePolling]);

  const latest = points[points.length - 1];
  const quotaPct = Math.round((usedM / quotaM) * 100);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between border-b border-slate-800 pb-6">
        <div>
          <p className="text-xs font-medium text-sky-400">Inference Economics &amp; Capacity</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-50">
            Nebius Token Factory Dashboard
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-400">
            Real-time visualization of token consumption rates, TTFT &amp; p95 latency metrics, and quota trends.
            Data stream is <span className="text-slate-200 font-medium">simulated server-side telemetry</span> for operational dashboard validation.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setLivePolling((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              livePolling
                ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300'
                : 'border-slate-700 bg-[#111827] text-slate-400'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            Polling {livePolling ? 'On' : 'Paused'}
          </button>
          <button
            onClick={loadTelemetry}
            aria-label="Refresh Nebius telemetry"
            className="p-2 rounded-md border border-slate-700 bg-[#111827] text-slate-300 hover:text-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          <div className="text-xs text-slate-400">Current Token Rate</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-sky-400">
            {latest ? `${latest.totalTokensK}k` : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500">Tokens per 5-min window</div>
        </div>
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          <div className="text-xs text-slate-400">Median TTFT</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-emerald-400">
            {latest ? `${latest.ttftMs} ms` : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500">Time to first token</div>
        </div>
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          <div className="text-xs text-slate-400">p95 Latency</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-100">
            {latest ? `${latest.p95LatencyMs} ms` : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500">Tail inference response</div>
        </div>
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          <div className="text-xs text-slate-400">Monthly Quota Used</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-amber-300">
            {quotaPct}%
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {usedM.toFixed(1)}M / {quotaM}M tokens
          </div>
        </div>
      </div>

      {/* Quota progress bar */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
        <div className="flex items-baseline justify-between text-xs mb-2">
          <span className="text-slate-300 font-medium">Token Quota Allocation</span>
          <span className="font-mono tabular-nums text-slate-400">
            {usedM.toFixed(1)}M used · {(quotaM - usedM).toFixed(1)}M remaining{polledAt ? ` · Updated ${polledAt}` : ''}
          </span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
          <div className="h-full bg-sky-400 rounded-full transition-all duration-300" style={{ width: `${quotaPct}%` }} />
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          <h2 className="text-base font-semibold text-slate-100">Token Consumption Rate</h2>
          <p className="text-xs text-slate-400 mb-4">Input vs Output tokens (thousands per 5-min interval)</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={points} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="inTok" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#38BDF8" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="outTok" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="time" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', fontSize: 12, borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="inputTokensK" name="Input (k)" stroke="#38BDF8" fill="url(#inTok)" strokeWidth={2} />
                <Area type="monotone" dataKey="outputTokensK" name="Output (k)" stroke="#10B981" fill="url(#outTok)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          <h2 className="text-base font-semibold text-slate-100">Latency &amp; Quota Trend</h2>
          <p className="text-xs text-slate-400 mb-4">TTFT and p95 latency in milliseconds</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={points} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="time" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', fontSize: 12, borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="ttftMs" name="TTFT (ms)" stroke="#10B981" strokeWidth={2} />
                <Line type="monotone" dataKey="p95LatencyMs" name="p95 (ms)" stroke="#F59E0B" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
