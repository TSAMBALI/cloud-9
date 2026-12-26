import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  BarChart3,
  Layers,
  Bot,
  Boxes,
  Globe2,
  MapPin,
  Cpu,
  Activity,
  Code2,
  FileText,
  Search,
  SlidersHorizontal,
  Menu,
  X,
  ArrowUpRight,
  Star,
} from 'lucide-react';
import { ASSET_PATHS, INITIAL_CAPABILITIES } from './data/suiteData';
import type { CustomInstructionProfile, ModuleId } from './types';
import { AnalyticsStudio } from './components/AnalyticsStudio';
import { DraftStudio } from './components/DraftStudio';
import { MultiAgentConsole } from './components/MultiAgentConsole';
import { CapabilityCatalogue } from './components/CapabilityCatalogue';
import { MetaXRStudio } from './components/MetaXRStudio';
import { GeoMapDashboard } from './components/GeoMapDashboard';
import { NvidiaTensorRTStudio } from './components/NvidiaTensorRTStudio';
import { NebiusTokenFactory } from './components/NebiusTokenFactory';
import { VSPlatformStudio } from './components/VSPlatformStudio';
import { DeclarationReport } from './components/DeclarationReport';
import { CommandPalette } from './components/CommandPalette';
import { CustomInstructionsModal } from './components/CustomInstructionsModal';

const NAV_GROUPS: { label: string; items: { id: ModuleId; name: string; icon: React.ComponentType<{ className?: string }> }[] }[] = [
  {
    label: 'Championship Core',
    items: [
      { id: 'overview', name: 'Overview', icon: LayoutDashboard },
      { id: 'analytics', name: 'Analytics Studio', icon: BarChart3 },
      { id: 'draft', name: 'Draft Studio', icon: Layers },
      { id: 'agents', name: 'Multi-Agent Console', icon: Bot },
      { id: 'catalogue', name: '10k Catalogue', icon: Boxes },
    ],
  },
  {
    label: 'Spatial & Geo',
    items: [
      { id: 'metaxr', name: 'MetaXRStudio 3D', icon: Globe2 },
      { id: 'geomap', name: 'GeoMapDashboard', icon: MapPin },
    ],
  },
  {
    label: 'Compute & Dev',
    items: [
      { id: 'tensorrt', name: 'TensorRT Studio', icon: Cpu },
      { id: 'nebius', name: 'Nebius Token Factory', icon: Activity },
      { id: 'vsplatform', name: 'VS & JetBrains', icon: Code2 },
    ],
  },
  {
    label: 'Governance',
    items: [
      { id: 'declaration', name: 'Declaration Report', icon: FileText },
    ],
  },
];

const DEFAULT_FAVS = ['CAP-0001', 'CAP-0003', 'CAP-0007', 'CAP-0008', 'CAP-0012'];

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [instructionsOpen, setInstructionsOpen] = useState(false);
  const [gmpQuotaReached, setGmpQuotaReached] = useState(false);

  const [favourites, setFavourites] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('las_favourites');
      return raw ? JSON.parse(raw) : DEFAULT_FAVS;
    } catch {
      return DEFAULT_FAVS;
    }
  });

  const [customInstructions, setCustomInstructions] = useState<string>(() => {
    try {
      return localStorage.getItem('las_custom_instructions') ?? '';
    } catch {
      return '';
    }
  });

  const [instructionProfiles, setInstructionProfiles] = useState<CustomInstructionProfile[]>(() => {
    try {
      const raw = localStorage.getItem('las_instruction_profiles');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('las_favourites', JSON.stringify(favourites));
  }, [favourites]);

  useEffect(() => {
    localStorage.setItem('las_custom_instructions', customInstructions);
  }, [customInstructions]);

  useEffect(() => {
    localStorage.setItem('las_instruction_profiles', JSON.stringify(instructionProfiles));
  }, [instructionProfiles]);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Tier 1 Google Maps Platform quota banner listener (Demo Key Specialization)
  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaReached(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const toggleFavourite = (id: string) => {
    setFavourites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSaveProfile = (name: string, instructions: string) => {
    setInstructionProfiles((prev) => [
      { id: `${Date.now()}`, name, instructions, updatedAt: new Date().toISOString() },
      ...prev,
    ]);
  };

  const handleDeleteProfile = (id: string) => {
    setInstructionProfiles((prev) => prev.filter((p) => p.id !== id));
  };

  const activeNavName = NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === activeModule)?.name ?? 'Overview';
  const implementedCount = INITIAL_CAPABILITIES.filter((c) => c.status === 'Implemented' || c.status === 'Tested').length;
  const favouriteCaps = INITIAL_CAPABILITIES.filter((c) => favourites.includes(c.id));

  const renderOverview = () => (
    <div className="space-y-8">
      {/* Hero Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-7 bg-[#111827] border border-slate-800 rounded-lg p-7 flex flex-col justify-between gap-6">
          <div>
            <p className="text-xs font-medium text-sky-400">
              Cloud9 × JetBrains Hackathon 2026 · Category 2 · Independent Proposal
            </p>
            <h1 className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight text-slate-50 leading-tight">
              Championship Intelligence &amp; Strategic Analytics Console
            </h1>
            <p className="mt-3 text-sm text-slate-300 leading-relaxed max-w-2xl">
              Founded by <span className="text-slate-100 font-medium">Arie-Ariadne Dewatson</span>. Unifies League of Legends macro scouting, Fearless Draft management, seven bounded Gemini specialist agents, an interactive Three.js European town map, Google Maps node intelligence, and inference telemetry.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => setActiveModule('draft')}
              className="px-4 py-2.5 text-xs font-medium text-slate-950 bg-sky-400 hover:bg-sky-300 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Open Fearless Draft Studio
            </button>
            <button
              onClick={() => setActiveModule('metaxr')}
              className="px-4 py-2.5 text-xs font-medium text-slate-200 bg-[#0B0F17] border border-slate-700 hover:border-sky-400 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Launch MetaXR 3D Town
            </button>
            <button
              onClick={() => setActiveModule('declaration')}
              className="px-4 py-2.5 text-xs font-medium text-slate-300 hover:text-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              Read Declaration Report →
            </button>
          </div>
        </div>

        <div className="xl:col-span-5 relative rounded-lg overflow-hidden border border-slate-800 bg-[#111827] min-h-[240px]">
          <img
            src={ASSET_PATHS.heroArena}
            alt="Minimalist modern esports championship arena analytics command room"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-5">
            <div className="text-xs font-medium text-slate-100">Category 2 Primary Focus</div>
            <div className="text-xs text-slate-300 mt-0.5">
              Macro scouting · Bo3 Fearless Draft · Human-reviewed AI assistance
            </div>
          </div>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          <div className="text-xs text-slate-400">Active Modules</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-emerald-400">{implementedCount}</div>
          <div className="mt-1 text-xs text-slate-500">Implemented or tested in build</div>
        </div>
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          <div className="text-xs text-slate-400">Catalogue Target</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-50">10,000</div>
          <div className="mt-1 text-xs text-slate-500">10 families · roadmap architecture</div>
        </div>
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          <div className="text-xs text-slate-400">Specialist Agents</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-sky-400">7</div>
          <div className="mt-1 text-xs text-slate-500">Live Gemini server endpoints</div>
        </div>
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          <div className="text-xs text-slate-400">Saved Favourites</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-amber-300">{favourites.length}</div>
          <div className="mt-1 text-xs text-slate-500">Synced locally via browser</div>
        </div>
      </div>

      {/* Quick-Launch Studio Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {[
          { id: 'analytics' as ModuleId, title: 'Championship Analytics Studio', desc: 'Objective control, GD@15 trends, side-performance filters, and CSV export.' },
          { id: 'draft' as ModuleId, title: 'Fearless Draft Studio', desc: 'Bo3 pick/ban board with automatic series locking, radar profile, and AI evaluation.' },
          { id: 'agents' as ModuleId, title: 'Multi-Agent & Qloo Bridge', desc: 'Seven specialist coaching agents, voice dictation, and cross-domain cultural reasoning.' },
          { id: 'metaxr' as ModuleId, title: 'MetaXRStudio 3D Town Map', desc: 'Three.js European civic plaza, EU flag pulse rhythm, Ode to Joy audio, weather & OpenUSD.' },
          { id: 'geomap' as ModuleId, title: 'GeoMapDashboard', desc: 'Google Maps Places API (New), density rings, 3D affinity radar & node latency polling.' },
          { id: 'tensorrt' as ModuleId, title: 'TensorRT & Nebius Compute', desc: 'Quantization benchmarks, batch curves, token consumption, and latency dashboards.' },
        ].map((card) => (
          <button
            key={card.id}
            onClick={() => setActiveModule(card.id)}
            className="text-left bg-[#111827] border border-slate-800 hover:border-sky-400/50 rounded-lg p-5 flex flex-col justify-between gap-4 transition-colors group"
          >
            <div>
              <h2 className="text-base font-semibold text-slate-100 group-hover:text-sky-300 transition-colors">
                {card.title}
              </h2>
              <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">{card.desc}</p>
            </div>
            <div className="inline-flex items-center gap-1 text-xs font-medium text-sky-400">
              Open Studio <ArrowUpRight className="w-3.5 h-3.5" />
            </div>
          </button>
        ))}
      </div>

      {/* Saved Favourites Bar */}
      {favouriteCaps.length > 0 && (
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-100 inline-flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-300 fill-current" />
              Pinned Favourite Capabilities
            </h2>
            <button
              onClick={() => setActiveModule('catalogue')}
              className="text-xs text-sky-400 hover:text-sky-300"
            >
              Manage in Catalogue →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {favouriteCaps.map((cap) => (
              <button
                key={cap.id}
                onClick={() => setActiveModule(cap.moduleTarget)}
                className="text-left px-3.5 py-2.5 rounded-md bg-[#0B0F17] border border-slate-800 hover:border-slate-700 transition-colors"
              >
                <div className="text-[11px] font-mono text-slate-500">{cap.id} · {cap.status}</div>
                <div className="text-xs font-medium text-slate-200 truncate mt-0.5">{cap.name}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const renderContent = () => {
    switch (activeModule) {
      case 'analytics': return <AnalyticsStudio />;
      case 'draft': return <DraftStudio customInstructions={customInstructions} />;
      case 'agents': return <MultiAgentConsole customInstructions={customInstructions} />;
      case 'catalogue':
        return (
          <CapabilityCatalogue
            favourites={favourites}
            onToggleFavourite={toggleFavourite}
            onNavigate={setActiveModule}
          />
        );
      case 'metaxr': return <MetaXRStudio />;
      case 'geomap': return <GeoMapDashboard />;
      case 'tensorrt': return <NvidiaTensorRTStudio />;
      case 'nebius': return <NebiusTokenFactory />;
      case 'vsplatform': return <VSPlatformStudio customInstructions={customInstructions} />;
      case 'declaration': return <DeclarationReport />;
      default: return renderOverview();
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex flex-col">
      {/* Required Google Maps Platform Demo Key Quota Banner (Case A) */}
      {gmpQuotaReached && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:flex-col w-60 shrink-0 border-r border-slate-800/90 bg-[#0E131E] sticky top-0 h-screen overflow-y-auto">
          <div className="px-5 py-5 border-b border-slate-800/80">
            <button
              onClick={() => setActiveModule('overview')}
              className="text-base font-bold tracking-tight text-slate-50 font-display whitespace-nowrap"
            >
              LLM_AGENT_SUITE
            </button>
            <div className="text-[11px] text-slate-500 mt-0.5">Championship Console</div>
          </div>

          <nav className="flex-1 p-3 space-y-5">
            {NAV_GROUPS.map((group) => (
              <div key={group.label}>
                <div className="px-2.5 mb-1.5 text-[11px] font-medium text-slate-500">{group.label}</div>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeModule === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => setActiveModule(item.id)}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-sky-400/15 text-sky-300'
                            : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          <div className="p-3 border-t border-slate-800/80 text-[11px] text-slate-500">
            Arie-Ariadne Dewatson · 2026
          </div>
        </aside>

        {/* Mobile Drawer Sidebar */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="w-64 bg-[#0E131E] border-r border-slate-800 h-full overflow-y-auto p-4 flex flex-col">
              <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                <span className="text-base font-bold text-slate-50 font-display">LLM_AGENT_SUITE</span>
                <button onClick={() => setMobileNavOpen(false)} aria-label="Close navigation" className="text-slate-400">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="mt-4 space-y-5 flex-1">
                {NAV_GROUPS.map((group) => (
                  <div key={group.label}>
                    <div className="px-2 mb-1.5 text-[11px] font-medium text-slate-500">{group.label}</div>
                    <div className="space-y-1">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = activeModule === item.id;
                        return (
                          <button
                            key={item.id}
                            onClick={() => {
                              setActiveModule(item.id);
                              setMobileNavOpen(false);
                            }}
                            className={`w-full flex items-center gap-2.5 px-2.5 py-2.5 text-sm font-medium rounded-md transition-colors ${
                              active ? 'bg-sky-400/15 text-sky-300' : 'text-slate-300 hover:bg-slate-800/60'
                            }`}
                          >
                            <Icon className="w-4 h-4 shrink-0" />
                            <span>{item.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </nav>
            </div>
            <div className="flex-1 bg-black/60" onClick={() => setMobileNavOpen(false)} />
          </div>
        )}

        {/* Main Content Viewport */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 border-b border-slate-800/90 bg-[#0B0F17] sticky top-0 z-30 flex items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden p-1.5 rounded-md text-slate-300 hover:bg-slate-800"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="text-sm text-slate-400 truncate">
                Suite Console <span className="mx-1.5 text-slate-600">/</span>{' '}
                <span className="text-slate-100 font-medium">{activeNavName}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => setPaletteOpen(true)}
                className="inline-flex items-center gap-2 px-3 py-1.5 text-xs text-slate-300 bg-[#111827] border border-slate-800 hover:border-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <Search className="w-3.5 h-3.5 text-slate-400" />
                <span className="hidden sm:inline">Command Palette</span>
                <kbd className="hidden sm:inline font-mono text-[10px] text-slate-500 border border-slate-700 rounded px-1">
                  Ctrl+K
                </kbd>
              </button>

              <button
                onClick={() => setInstructionsOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#111827] border border-slate-800 hover:border-sky-400/60 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
                <span className="hidden sm:inline">Instructions</span>
              </button>
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
            {renderContent()}
          </main>
        </div>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={setActiveModule}
        onOpenInstructions={() => setInstructionsOpen(true)}
      />

      <CustomInstructionsModal
        open={instructionsOpen}
        onClose={() => setInstructionsOpen(false)}
        activeInstructions={customInstructions}
        profiles={instructionProfiles}
        onSaveInstructions={setCustomInstructions}
        onSaveProfile={handleSaveProfile}
        onDeleteProfile={handleDeleteProfile}
      />
    </div>
  );
}
