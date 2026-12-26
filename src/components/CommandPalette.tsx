import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, ArrowRight, SlidersHorizontal, X } from 'lucide-react';
import { INITIAL_CAPABILITIES } from '../data/suiteData';
import type { ModuleId } from '../types';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (module: ModuleId) => void;
  onOpenInstructions: () => void;
}

const MODULE_ACTIONS: { id: ModuleId; label: string; category: string; hint: string }[] = [
  { id: 'overview', label: 'Command Overview', category: 'Navigation', hint: 'Suite hub & KPIs' },
  { id: 'analytics', label: 'Championship Analytics Studio', category: 'Esports', hint: 'Macro trends & CSV export' },
  { id: 'draft', label: 'Draft Intelligence Studio', category: 'Esports', hint: 'Bo3 Fearless Draft organizer' },
  { id: 'agents', label: 'Multi-Agent Intelligence Console', category: 'AI', hint: '7 agents & Qloo Bridge' },
  { id: 'catalogue', label: '10,000-Capability Catalogue', category: 'Architecture', hint: 'Roadmap & favourites' },
  { id: 'metaxr', label: 'MetaXRStudio (3D Town Map)', category: 'Spatial', hint: 'EU flag, Ode to Joy & Omniverse' },
  { id: 'geomap', label: 'GeoMapDashboard', category: 'Spatial', hint: 'Google Maps, 3D radar & node polling' },
  { id: 'tensorrt', label: 'NvidiaTensorRTStudio', category: 'Compute', hint: 'Quantization & throughput charts' },
  { id: 'nebius', label: 'Nebius Token Factory', category: 'Compute', hint: 'Token rates & latency trends' },
  { id: 'vsplatform', label: 'VS Platform & JetBrains Workbench', category: 'Dev', hint: 'Code assistant & checklist' },
  { id: 'declaration', label: 'Founder Declaration Report', category: 'Governance', hint: 'Executive letter & PDF' },
];

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  onNavigate,
  onOpenInstructions,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const modules = MODULE_ACTIONS.filter(
      (m) => !q || m.label.toLowerCase().includes(q) || m.hint.toLowerCase().includes(q) || m.category.toLowerCase().includes(q)
    );
    const caps = INITIAL_CAPABILITIES.filter(
      (c) =>
        q &&
        (c.name.toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q) ||
          c.family.toLowerCase().includes(q))
    ).slice(0, 6);
    return { modules, caps };
  }, [query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/70"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl bg-[#111827] border border-slate-700 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-800">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && results.modules.length > 0) {
                onNavigate(results.modules[0].id);
                onClose();
              }
            }}
            placeholder="Jump to studio, search capability ID, or open preferences..."
            className="flex-1 bg-transparent text-sm text-slate-100 placeholder-slate-500 focus:outline-none"
          />
          <button onClick={onClose} aria-label="Close command palette" className="text-slate-400 hover:text-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2 space-y-3">
          <div>
            <div className="px-2.5 py-1 text-[11px] font-medium text-slate-500">Quick Actions</div>
            <button
              onClick={() => {
                onClose();
                onOpenInstructions();
              }}
              className="w-full flex items-center justify-between px-3 py-2 text-sm text-slate-200 hover:bg-slate-800 rounded-md transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
                Edit Custom Instructions
              </span>
              <span className="text-xs text-slate-500">Gemini prompt preferences</span>
            </button>
          </div>

          <div>
            <div className="px-2.5 py-1 text-[11px] font-medium text-slate-500">Studio Modules</div>
            {results.modules.length === 0 ? (
              <div className="px-3 py-2 text-xs text-slate-500">No matching modules.</div>
            ) : (
              results.modules.map((m) => (
                <button
                  key={m.id}
                  onClick={() => {
                    onNavigate(m.id);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 text-sm text-slate-200 hover:bg-slate-800 rounded-md transition-colors"
                >
                  <span>
                    {m.label}{' '}
                    <span className="text-xs text-slate-500">· {m.hint}</span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                </button>
              ))
            )}
          </div>

          {results.caps.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[11px] font-medium text-slate-500">Catalogue Matches</div>
              {results.caps.map((cap) => (
                <button
                  key={cap.id}
                  onClick={() => {
                    onNavigate(cap.moduleTarget);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 text-sm text-slate-200 hover:bg-slate-800 rounded-md transition-colors"
                >
                  <span className="truncate">
                    <span className="font-mono text-xs text-sky-400 mr-2">{cap.id}</span>
                    {cap.name}
                  </span>
                  <span className="text-xs text-slate-500 shrink-0 ml-2">{cap.status}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
