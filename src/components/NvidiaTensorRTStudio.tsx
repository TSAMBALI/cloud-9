import React, { useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Play, Cpu } from 'lucide-react';
import { ASSET_PATHS } from '../data/suiteData';

type Precision = 'FP32' | 'FP16' | 'FP8' | 'INT4';

const PRECISION_MULTIPLIERS: Record<Precision, { speed: number; vramRatio: number; qualityNote: string }> = {
  FP32: { speed: 1.0, vramRatio: 1.0, qualityNote: 'Baseline reference accuracy' },
  FP16: { speed: 2.35, vramRatio: 0.52, qualityNote: 'Minimal loss, standard TensorRT profile' },
  FP8: { speed: 4.1, vramRatio: 0.28, qualityNote: 'Balanced Hopper/Ada acceleration' },
  INT4: { speed: 5.8, vramRatio: 0.17, qualityNote: 'Highest throughput; verify calibration' },
};

const BASE_HISTORY = [
  { run: 'R1', fp32: 42, fp16: 96, fp8: 162, int4: 224 },
  { run: 'R2', fp32: 44, fp16: 102, fp8: 171, int4: 238 },
  { run: 'R3', fp32: 43, fp16: 108, fp8: 180, int4: 251 },
  { run: 'R4', fp32: 45, fp16: 112, fp8: 188, int4: 263 },
  { run: 'R5', fp32: 45, fp16: 118, fp8: 198, int4: 278 },
  { run: 'R6', fp32: 46, fp16: 121, fp8: 206, int4: 290 },
];

export const NvidiaTensorRTStudio: React.FC = () => {
  const [precision, setPrecision] = useState<Precision>('FP8');
  const [batchSize, setBatchSize] = useState<number>(8);
  const [modelFamily, setModelFamily] = useState('Draft Evaluator 8B');
  const [history, setHistory] = useState(BASE_HISTORY);
  const [lastRunMsg, setLastRunMsg] = useState<string | null>(null);

  const mult = PRECISION_MULTIPLIERS[precision];
  const baseTps = modelFamily.includes('8B') ? 46 : modelFamily.includes('VLM') ? 28 : 19;
  const estTps = Math.round(baseTps * mult.speed * (1 + Math.log2(batchSize) * 0.28));
  const estLatencyMs = Math.max(4, Math.round((1000 / estTps) * Math.sqrt(batchSize) * 1.4));
  const estVramGb = ((modelFamily.includes('8B') ? 16.4 : modelFamily.includes('VLM') ? 24.8 : 34.2) * mult.vramRatio).toFixed(1);

  const runSimulatedBenchmark = () => {
    const nextIdx = history.length + 1;
    const jitter = 1 + (Math.random() - 0.35) * 0.08;
    const nextPoint = {
      run: `R${nextIdx}`,
      fp32: Math.round(46 * jitter),
      fp16: Math.round(122 * jitter),
      fp8: Math.round(208 * jitter),
      int4: Math.round(295 * jitter),
    };
    setHistory((prev) => [...prev.slice(-7), nextPoint]);
    setLastRunMsg(`Logged simulated ${precision} benchmark (batch ${batchSize}) at ${estTps} tok/s (${estLatencyMs}ms/step).`);
  };

  const batchCompare = [1, 4, 8, 16, 32].map((b) => ({
    batch: `B${b}`,
    throughput: Math.round(baseTps * mult.speed * (1 + Math.log2(b) * 0.28)),
  }));

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-800 pb-6">
        <p className="text-xs font-medium text-sky-400">Model Optimization &amp; Inference Reference</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-50">
          NvidiaTensorRTStudio
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-400">
          Explore quantization trade-offs (FP32, FP16, FP8, INT4), batch throughput curves, and historical optimization progress.
          All figures shown are <span className="text-slate-200 font-medium">simulated reference estimates</span> — not live local GPU hardware telemetry.
        </p>
      </div>

      {/* Hardware Hero Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 rounded-lg overflow-hidden border border-slate-800 bg-[#111827] relative">
          <img
            src={ASSET_PATHS.tensorrtCluster}
            alt="Precision dark anodized aluminum GPU compute server blades"
            referrerPolicy="no-referrer"
            className="w-full h-56 lg:h-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-4">
            <div className="text-xs font-medium text-slate-100">Reference Engine Profile</div>
            <div className="text-xs text-slate-300 mt-0.5">{modelFamily} · {precision} · Batch {batchSize}</div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#111827] border border-slate-800 rounded-lg p-5 flex flex-col justify-between gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Model Workload</label>
              <select
                value={modelFamily}
                onChange={(e) => setModelFamily(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#0B0F17] border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:border-sky-400"
              >
                <option>Draft Evaluator 8B</option>
                <option>Multimodal VLM 14B</option>
                <option>Neural Operator PDE</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Quantization Precision</label>
              <div className="grid grid-cols-4 gap-1 p-1 bg-[#0B0F17] border border-slate-800 rounded-md">
                {(['FP32', 'FP16', 'FP8', 'INT4'] as const).map((p) => (
                  <button
                    key={p}
                    onClick={() => setPrecision(p)}
                    className={`py-1 text-xs font-medium rounded transition-colors ${
                      precision === p ? 'bg-sky-400 text-slate-950' : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Batch Size: {batchSize}</label>
              <input
                type="range"
                min={1}
                max={32}
                step={1}
                value={batchSize}
                onChange={(e) => setBatchSize(Number(e.target.value))}
                className="w-full mt-2 accent-sky-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 border-t border-slate-800 pt-4">
            <div>
              <div className="text-xs text-slate-400">Est. Throughput</div>
              <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-emerald-400">{estTps} tok/s</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Est. Step Latency</div>
              <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-100">{estLatencyMs} ms</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Est. VRAM Footprint</div>
              <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-sky-400">{estVramGb} GB</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
            <span className="text-xs text-slate-400 inline-flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-sky-400" />
              {mult.qualityNote}
            </span>
            <button
              onClick={runSimulatedBenchmark}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-950 bg-sky-400 hover:bg-sky-300 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5" />
              Run Benchmark Simulation
            </button>
          </div>
          {lastRunMsg && <div className="text-xs text-emerald-300">{lastRunMsg}</div>}
        </div>
      </div>

      {/* Historical Recharts Dashboards */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          <h2 className="text-base font-semibold text-slate-100">Historical GPU Inference Throughput</h2>
          <p className="text-xs text-slate-400 mb-4">Tokens per second across precision optimization passes (simulated)</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="run" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', fontSize: 12, borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="int4" name="INT4" stroke="#10B981" strokeWidth={2} />
                <Line type="monotone" dataKey="fp8" name="FP8" stroke="#38BDF8" strokeWidth={2} />
                <Line type="monotone" dataKey="fp16" name="FP16" stroke="#F59E0B" strokeWidth={2} />
                <Line type="monotone" dataKey="fp32" name="FP32" stroke="#94A3B8" strokeWidth={1.5} strokeDasharray="4 4" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          <h2 className="text-base font-semibold text-slate-100">Batch Scaling ({precision})</h2>
          <p className="text-xs text-slate-400 mb-4">Projected throughput scaling by concurrent batch size</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={batchCompare} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="batch" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', fontSize: 12, borderRadius: 8 }} />
                <Bar dataKey="throughput" name="tok/s" fill="#38BDF8" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
