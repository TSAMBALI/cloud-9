import React, { useMemo, useState } from 'react';
import { Search, Star, ArrowUpRight } from 'lucide-react';
import { CATALOGUE_FAMILIES, INITIAL_CAPABILITIES } from '../data/suiteData';
import type { CapabilityStatus, ModuleId } from '../types';

interface CapabilityCatalogueProps {
  favourites: string[];
  onToggleFavourite: (id: string) => void;
  onNavigate: (module: ModuleId) => void;
}

export const CapabilityCatalogue: React.FC<CapabilityCatalogueProps> = ({
  favourites,
  onToggleFavourite,
  onNavigate,
}) => {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | CapabilityStatus | 'Favourites'>('All');
  const [familyFilter, setFamilyFilter] = useState<string>('All');

  const implementedCount = INITIAL_CAPABILITIES.filter((c) => c.status === 'Implemented' || c.status === 'Tested').length;
  const designedCount = INITIAL_CAPABILITIES.filter((c) => c.status === 'Designed').length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return INITIAL_CAPABILITIES.filter((item) => {
      if (statusFilter === 'Favourites' && !favourites.includes(item.id)) return false;
      if (statusFilter !== 'All' && statusFilter !== 'Favourites' && item.status !== statusFilter) return false;
      if (familyFilter !== 'All' && item.family !== familyFilter) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.id.toLowerCase().includes(q) &&
        !item.purpose.toLowerCase().includes(q) &&
        !item.family.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [query, statusFilter, familyFilter, favourites]);

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-800 pb-6">
        <p className="text-xs font-medium text-sky-400">Modular Architecture Roadmap</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-50">
          10,000-Capability Catalogue &amp; Favourites
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-400">
          Designed around 10 functional families of 1,000 planned slots each. This release transparently distinguishes between{' '}
          <span className="text-emerald-400 font-medium">{implementedCount} implemented/tested modules</span> active in this console and{' '}
          <span className="text-amber-300 font-medium">{designedCount} staged roadmap entries</span> — never inflating future slots as completed features.
        </p>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          <div className="text-xs text-slate-400">Long-Term Target</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-50">10,000</div>
          <div className="mt-1 text-xs text-slate-500">10 families × 1,000 slots</div>
        </div>
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          <div className="text-xs text-slate-400">Active &amp; Verifiable Here</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-emerald-400">{implementedCount}</div>
          <div className="mt-1 text-xs text-slate-500">Implemented or tested in build</div>
        </div>
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          <div className="text-xs text-slate-400">Staged Roadmap Specs</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-amber-300">{designedCount}</div>
          <div className="mt-1 text-xs text-slate-500">Pending APIs, paid tiers, or research</div>
        </div>
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          <div className="text-xs text-slate-400">Saved Favourites</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-sky-400">{favourites.length}</div>
          <div className="mt-1 text-xs text-slate-500">Persisted in browser storage</div>
        </div>
      </div>

      {/* 10 Family Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
        {CATALOGUE_FAMILIES.map((fam) => {
          const active = familyFilter === fam.name;
          return (
            <button
              key={fam.id}
              onClick={() => setFamilyFilter(active ? 'All' : fam.name)}
              className={`text-left p-4 rounded-lg border transition-colors ${
                active
                  ? 'bg-[#172033] border-sky-400/60'
                  : 'bg-[#111827] border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="text-xs font-mono tabular-nums text-slate-500">
                {fam.implementedCount} active / {fam.plannedSlots} slots
              </div>
              <div className="mt-1 text-sm font-medium text-slate-100 leading-snug">{fam.name}</div>
              <p className="mt-1 text-xs text-slate-400 line-clamp-2">{fam.description}</p>
            </button>
          );
        })}
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search ID, tool name, purpose, or family..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#111827] border border-slate-700 rounded-md text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#111827] border border-slate-800 rounded-md">
          {(['All', 'Favourites', 'Implemented', 'Tested', 'Designed'] as const).map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === status ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:text-slate-50'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Catalogue Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.length === 0 ? (
          <div className="md:col-span-2 bg-[#111827] border border-dashed border-slate-800 rounded-lg p-10 text-center text-sm text-slate-400">
            No capabilities match your current search or filter.
          </div>
        ) : (
          filtered.map((item) => {
            const isFav = favourites.includes(item.id);
            const statusColor =
              item.status === 'Implemented'
                ? 'text-emerald-400'
                : item.status === 'Tested'
                  ? 'text-sky-400'
                  : 'text-amber-300';
            return (
              <div key={item.id} className="bg-[#111827] border border-slate-800 rounded-lg p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums">
                        {item.id} · v{item.version} · <span className={statusColor}>{item.status}</span>
                      </div>
                      <h3 className="mt-1 text-base font-semibold text-slate-100">{item.name}</h3>
                    </div>
                    <button
                      onClick={() => onToggleFavourite(item.id)}
                      aria-label={isFav ? `Remove ${item.name} from favourites` : `Save ${item.name} to favourites`}
                      className={`p-2 rounded-md border transition-colors shrink-0 ${
                        isFav
                          ? 'border-amber-400/50 bg-amber-400/10 text-amber-300'
                          : 'border-slate-700 bg-[#0B0F17] text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      <Star className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                  <p className="mt-2 text-sm text-slate-300 leading-relaxed">{item.purpose}</p>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-400">
                    <div><span className="text-slate-500">Kind:</span> {item.kind}</div>
                    <div><span className="text-slate-500">Scope:</span> {item.permissionScope}</div>
                    <div className="col-span-2"><span className="text-slate-500">Source:</span> {item.dataSource}</div>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-slate-800 pt-3">
                  <span className="text-xs text-slate-500 truncate">{item.family}</span>
                  <button
                    onClick={() => onNavigate(item.moduleTarget)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300 whitespace-nowrap shrink-0"
                  >
                    Open Module <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
