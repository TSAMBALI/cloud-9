import React, { useMemo, useState } from 'react';
import { Download, RefreshCw, Check } from 'lucide-react';
import { ASSET_PATHS } from '../data/suiteData';

export type TimeOfDay = 'dawn' | 'day' | 'sunset' | 'night';
export type WeatherMode = 'clear' | 'rain' | 'snow';

interface OmniverseBridgeProps {
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  bpm: number;
  flagElevation: number;
}

export const OmniverseBridge: React.FC<OmniverseBridgeProps> = ({
  timeOfDay,
  weather,
  bpm,
  flagElevation,
}) => {
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const usdaManifest = useMemo(() => {
    const sunElev =
      timeOfDay === 'dawn' ? 14 : timeOfDay === 'day' ? 58 : timeOfDay === 'sunset' ? 11 : -18;
    const sunIntensity =
      timeOfDay === 'dawn' ? 2.1 : timeOfDay === 'day' ? 3.2 : timeOfDay === 'sunset' ? 2.6 : 0.35;
    return `#usda 1.0
(
    doc = "LLM_AGENT_SUITE MetaXRStudio OpenUSD Scene Bridge"
    defaultPrim = "World"
    metersPerUnit = 1
    upAxis = "Y"
)

def Xform "World"
{
    def Scope "Atmosphere"
    {
        string llm:timeOfDay = "${timeOfDay}"
        string llm:weatherMode = "${weather}"
        float llm:sunElevationDeg = ${sunElev}.0
        float llm:sunIntensity = ${sunIntensity}
    }

    def Xform "EuropeanCivicPlaza"
    {
        def Xform "CentralPavilion"
        {
            double3 xformOp:translate = (0, 0, 0)
            uniform token[] xformOpOrder = ["xformOp:translate"]
        }

        def Xform "EUFlagBanner"
        {
            float llm:heartbeatBpm = ${bpm}.0
            float llm:hoverAmplitudeMeters = ${flagElevation.toFixed(2)}
            string llm:textureSource = "procedural:eu_12_star_flag_srgb"
            double3 xformOp:translate = (0, 6.4, -3.5)
            uniform token[] xformOpOrder = ["xformOp:translate"]
        }

        def Xform "CanalAndBridges"
        {
            string llm:material = "OpticalWater_PBR"
        }
    }
}`;
  }, [timeOfDay, weather, bpm, flagElevation]);

  const handleSync = () => {
    setSyncedAt(new Date().toLocaleTimeString());
  };

  const handleDownloadUsda = () => {
    const blob = new Blob([usdaManifest], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `metaxr_eu_town_${timeOfDay}_${weather}.usda`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(usdaManifest);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored safely
    }
  };

  return (
    <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between p-5 border-b border-slate-800">
        <div>
          <h2 className="text-base font-semibold text-slate-100">Omniverse Bridge · OpenUSD Scene Export</h2>
          <p className="text-xs text-slate-400">
            Serializes active MetaXRStudio lighting, weather, and EU flag heartbeat kinematics into an inspectable OpenUSD (<code className="text-slate-300">.usda</code>) manifest for Nvidia Omniverse handoff.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={handleSync}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-700 bg-[#0B0F17] text-slate-200 hover:border-sky-400 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync Manifest
          </button>
          <button
            onClick={handleDownloadUsda}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-sky-400 hover:bg-sky-300 text-slate-950 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export .usda
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">
        <div className="lg:col-span-5 relative bg-[#0B0F17] border-b lg:border-b-0 lg:border-r border-slate-800">
          <img
            src={ASSET_PATHS.omniversePreview}
            alt="Reference architectural RTX visualization of a sunlit European waterfront smart town plaza"
            referrerPolicy="no-referrer"
            className="w-full h-56 lg:h-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-4">
            <div className="text-xs font-medium text-slate-100">RTX Path-Traced Target Reference</div>
            <div className="text-xs text-slate-300 mt-0.5">
              Time: {timeOfDay} · Weather: {weather} · BPM: {bpm}
              {syncedAt ? ` · Manifest synced ${syncedAt}` : ''}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 p-4 bg-[#0B0F17]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-mono text-slate-400">metaxr_eu_town.usda</span>
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : null}
              {copied ? 'Copied' : 'Copy USD'}
            </button>
          </div>
          <pre className="text-xs font-mono text-slate-300 overflow-x-auto max-h-64 leading-relaxed">
            {usdaManifest}
          </pre>
        </div>
      </div>
    </div>
  );
};
