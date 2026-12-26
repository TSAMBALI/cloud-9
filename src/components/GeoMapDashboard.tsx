import React, { useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Search, RefreshCw, Activity, Layers, Loader2 } from 'lucide-react';
import type { InfrastructureNode } from '../types';

interface PlaceSearchResult {
  id: string;
  displayName: string;
  formattedAddress: string;
  lat: number;
  lng: number;
  rating?: number | null;
}

const DEFAULT_CENTER = { lat: 50.1109, lng: 8.6821 }; // Frankfurt / Central Europe hub

const DEFAULT_AFFINITY = [
  { axis: 'Spatial XR', user: 88, metaXr: 94, vsIde: 62 },
  { axis: 'Strategy', user: 92, metaXr: 70, vsIde: 86 },
  { axis: 'Music / Audio', user: 79, metaXr: 88, vsIde: 48 },
  { axis: 'Architecture', user: 84, metaXr: 91, vsIde: 72 },
  { axis: 'Dev Ergonomics', user: 90, metaXr: 58, vsIde: 96 },
  { axis: 'EU Civic Culture', user: 86, metaXr: 82, vsIde: 68 },
];

// Interactive rotatable 3D Cultural Affinity Radar Plot (zero WebGL dependency so it renders reliably everywhere)
const RadarPlot3D: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [yaw, setYaw] = useState(0.55);
  const [pitch, setPitch] = useState(0.52);
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2 + 12;
    const radius = Math.min(w, h) * 0.34;
    const heightScale = 72;

    const project = (x: number, y: number, z: number) => {
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const x1 = x * cosY - z * sinY;
      const z1 = x * sinY + z * cosY;

      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);
      const y2 = y * cosP - z1 * sinP;
      const z2 = y * sinP + z1 * cosP;

      const scale = 360 / (360 + z2 * 0.55);
      return { px: cx + x1 * scale, py: cy - y2 * scale };
    };

    const axes = DEFAULT_AFFINITY.length;

    // Draw hexagonal reference rings at 0.33, 0.66, 1.0
    [0.33, 0.66, 1.0].forEach((level) => {
      ctx.beginPath();
      for (let i = 0; i <= axes; i++) {
        const a = (i % axes) * ((Math.PI * 2) / axes) - Math.PI / 2;
        const p = project(Math.cos(a) * radius * level, 0, Math.sin(a) * radius * level);
        if (i === 0) ctx.moveTo(p.px, p.py);
        else ctx.lineTo(p.px, p.py);
      }
      ctx.strokeStyle = 'rgba(148,163,184,0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
    });

    // Spokes + labels
    ctx.font = '11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < axes; i++) {
      const a = i * ((Math.PI * 2) / axes) - Math.PI / 2;
      const origin = project(0, 0, 0);
      const end = project(Math.cos(a) * radius, 0, Math.sin(a) * radius);
      ctx.beginPath();
      ctx.moveTo(origin.px, origin.py);
      ctx.lineTo(end.px, end.py);
      ctx.strokeStyle = 'rgba(148,163,184,0.24)';
      ctx.stroke();

      const lbl = project(Math.cos(a) * (radius + 26), 6, Math.sin(a) * (radius + 26));
      ctx.fillStyle = '#CBD5E1';
      ctx.fillText(DEFAULT_AFFINITY[i].axis, lbl.px, lbl.py);
    }

    const drawSeries = (
      values: number[],
      elev: number,
      stroke: string,
      fill: string
    ) => {
      ctx.beginPath();
      values.forEach((val, i) => {
        const a = i * ((Math.PI * 2) / axes) - Math.PI / 2;
        const r = (val / 100) * radius;
        const p = project(Math.cos(a) * r, elev * heightScale, Math.sin(a) * r);
        if (i === 0) ctx.moveTo(p.px, p.py);
        else ctx.lineTo(p.px, p.py);
      });
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.stroke();

      values.forEach((val, i) => {
        const a = i * ((Math.PI * 2) / axes) - Math.PI / 2;
        const r = (val / 100) * radius;
        const base = project(Math.cos(a) * r, 0, Math.sin(a) * r);
        const top = project(Math.cos(a) * r, elev * heightScale, Math.sin(a) * r);
        ctx.beginPath();
        ctx.moveTo(base.px, base.py);
        ctx.lineTo(top.px, top.py);
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 0.8;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(top.px, top.py, 3, 0, Math.PI * 2);
        ctx.fillStyle = stroke;
        ctx.fill();
      });
    };

    drawSeries(DEFAULT_AFFINITY.map((d) => d.vsIde), 0.12, '#10B981', 'rgba(16,185,129,0.16)');
    drawSeries(DEFAULT_AFFINITY.map((d) => d.metaXr), 0.42, '#F59E0B', 'rgba(245,158,11,0.18)');
    drawSeries(DEFAULT_AFFINITY.map((d) => d.user), 0.72, '#38BDF8', 'rgba(56,189,248,0.22)');
  }, [yaw, pitch]);

  return (
    <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 flex flex-col">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <div>
          <h2 className="text-base font-semibold text-slate-100">3D Cultural Affinity Radar Plot</h2>
          <p className="text-xs text-slate-400">Drag canvas to orbit the 3-layer domain comparison</p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-300">
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-0.5 bg-sky-400 inline-block" /> User Taste</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-0.5 bg-amber-400 inline-block" /> Meta XR Fit</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-0.5 bg-emerald-400 inline-block" /> VS Platform</span>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={480}
        height={290}
        onPointerDown={(e) => {
          dragRef.current = { active: true, x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.x;
          const dy = e.clientY - dragRef.current.y;
          dragRef.current = { active: true, x: e.clientX, y: e.clientY };
          setYaw((v) => v + dx * 0.01);
          setPitch((v) => Math.max(0.18, Math.min(1.25, v + dy * 0.008)));
        }}
        onPointerUp={() => { dragRef.current.active = false; }}
        onPointerLeave={() => { dragRef.current.active = false; }}
        className="w-full h-auto cursor-grab active:cursor-grabbing rounded bg-[#0B0F17] border border-slate-800/80"
      />
    </div>
  );
};

// Inner map overlay component using @vis.gl/react-google-maps hooks safely
interface MapSceneProps {
  nodes: InfrastructureNode[];
  searchResults: PlaceSearchResult[];
  showHeatmapRings: boolean;
  searchQueryTrigger: string;
  onSearchResults: (results: PlaceSearchResult[]) => void;
  onSearchError: (err: string | null) => void;
  onSearchLoading: (loading: boolean) => void;
  onSelectNode: (node: InfrastructureNode | null) => void;
  selectedNode: InfrastructureNode | null;
}

const MapSceneOverlay: React.FC<MapSceneProps> = ({
  nodes,
  searchResults,
  showHeatmapRings,
  searchQueryTrigger,
  onSearchResults,
  onSearchError,
  onSearchLoading,
  onSelectNode,
  selectedNode,
}) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const circlesRef = useRef<{ setMap: (target: unknown) => void }[]>([]);
  const lastKeyRef = useRef<string>('');
  const cbRef = useRef({ onSearchResults, onSearchError, onSearchLoading });
  cbRef.current = { onSearchResults, onSearchError, onSearchLoading };

  // Manage imperative density rings outside React state (modern replacement for deprecated HeatmapLayer)
  useEffect(() => {
    circlesRef.current.forEach((c) => c.setMap(null));
    circlesRef.current = [];
    if (!map || !showHeatmapRings) return;

    const gMaps = (window as unknown as {
      google?: {
        maps?: {
          Circle?: new (opts: Record<string, unknown>) => { setMap: (target: unknown) => void };
        };
      };
    }).google?.maps;
    const CircleCtor = gMaps?.Circle;
    if (!CircleCtor) return;

    const ringSources = [
      ...nodes.map((n) => ({ lat: n.lat, lng: n.lng, weight: n.utilization, color: '#38BDF8' })),
      ...searchResults.map((p) => ({ lat: p.lat, lng: p.lng, weight: 80, color: '#F59E0B' })),
    ];

    circlesRef.current = ringSources.map(
      (pt) =>
        new CircleCtor({
          map,
          center: { lat: pt.lat, lng: pt.lng },
          radius: 110000 + pt.weight * 2600,
          fillColor: pt.color,
          fillOpacity: 0.14,
          strokeColor: pt.color,
          strokeOpacity: 0.38,
          strokeWeight: 1,
          clickable: false,
        })
    );

    return () => {
      circlesRef.current.forEach((c) => c.setMap(null));
      circlesRef.current = [];
    };
  }, [map, nodes, searchResults, showHeatmapRings]);

  // Execute real Places API (New) text search only on explicit submitted query
  useEffect(() => {
    const trimmed = searchQueryTrigger.trim();
    if (!trimmed || !placesLib || !map || lastKeyRef.current === trimmed) return;

    let cancelled = false;
    cbRef.current.onSearchLoading(true);
    cbRef.current.onSearchError(null);

    const request = {
      textQuery: trimmed,
      fields: ['id', 'displayName', 'location', 'formattedAddress', 'rating'],
      maxResultCount: 6,
      locationBias: { lat: DEFAULT_CENTER.lat, lng: DEFAULT_CENTER.lng },
    };

    interface PlaceLike {
      id?: string;
      displayName?: string | null;
      formattedAddress?: string | null;
      rating?: number | null;
      location?: { lat: () => number; lng: () => number } | null;
    }

    placesLib.Place.searchByText(request)
      .then((res: { places?: PlaceLike[] }) => {
        if (cancelled) return;
        lastKeyRef.current = trimmed;
        const mapped: PlaceSearchResult[] = (res.places ?? [])
          .filter((p): p is PlaceLike & { location: { lat: () => number; lng: () => number } } => Boolean(p.location))
          .map((p) => ({
            id: p.id || `${p.displayName}`,
            displayName: p.displayName || 'Unnamed Place',
            formattedAddress: p.formattedAddress || '',
            lat: p.location.lat(),
            lng: p.location.lng(),
            rating: p.rating ?? null,
          }));
        cbRef.current.onSearchResults(mapped);
        if (mapped.length > 0) {
          map.panTo({ lat: mapped[0].lat, lng: mapped[0].lng });
        }
        cbRef.current.onSearchLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        lastKeyRef.current = trimmed;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429') || msg.includes('OVER_QUERY_LIMIT')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        cbRef.current.onSearchError(msg || 'Places search failed.');
        cbRef.current.onSearchLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [searchQueryTrigger, placesLib, map]);

  return (
    <>
      {nodes.map((node) => (
        <AdvancedMarker
          key={node.id}
          position={{ lat: node.lat, lng: node.lng }}
          title={`${node.name} (${node.latencyMs}ms)`}
          onClick={() => onSelectNode(node)}
        >
          <Pin
            background={node.status === 'operational' ? '#38BDF8' : node.status === 'busy' ? '#F59E0B' : '#EF4444'}
            borderColor="#0B0F17"
            glyphColor="#0B0F17"
          />
        </AdvancedMarker>
      ))}

      {searchResults.map((place) => (
        <AdvancedMarker
          key={place.id}
          position={{ lat: place.lat, lng: place.lng }}
          title={place.displayName}
        >
          <Pin background="#EAB308" borderColor="#0B0F17" glyphColor="#0B0F17" />
        </AdvancedMarker>
      ))}

      {selectedNode && (
        <InfoWindow
          position={{ lat: selectedNode.lat, lng: selectedNode.lng }}
          onCloseClick={() => onSelectNode(null)}
        >
          <div className="p-1 text-slate-900 min-w-[180px]">
            <div className="text-sm font-semibold">{selectedNode.name}</div>
            <div className="text-xs text-slate-600">{selectedNode.provider} · {selectedNode.region}</div>
            <div className="mt-1.5 text-xs font-mono tabular-nums">
              Latency: {selectedNode.latencyMs}ms · Load: {selectedNode.utilization}%
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              Simulated node availability telemetry
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const GeoMapDashboard: React.FC = () => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const [nodes, setNodes] = useState<InfrastructureNode[]>([]);
  const [polledAt, setPolledAt] = useState<string>('');
  const [pollingActive, setPollingActive] = useState(true);
  const [showHeatmapRings, setShowHeatmapRings] = useState(true);
  const [selectedNode, setSelectedNode] = useState<InfrastructureNode | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PlaceSearchResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const fetchNodes = async () => {
    try {
      const res = await fetch('/api/nodes/status');
      if (!res.ok) return;
      const data = await res.json();
      setNodes(data.nodes ?? []);
      setPolledAt(new Date(data.polledAt).toLocaleTimeString());
    } catch {
      // Quietly retain last known state on transient poll issue
    }
  };

  useEffect(() => {
    fetchNodes();
    if (!pollingActive) return;
    const id = window.setInterval(fetchNodes, 4500);
    return () => window.clearInterval(id);
  }, [pollingActive]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedQuery(searchInput.trim());
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between border-b border-slate-800 pb-6">
        <div>
          <p className="text-xs font-medium text-sky-400">Geospatial Intelligence &amp; Node Telemetry</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-50">
            GeoMapDashboard
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-400">
            Google Maps Platform overlay combining live Places API (New) venue discovery, cultural/compute density radius rings, a rotatable 3D cultural affinity radar, and simulated global AI node latency polling.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowHeatmapRings((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              showHeatmapRings
                ? 'border-sky-400/50 bg-sky-500/10 text-sky-300'
                : 'border-slate-700 bg-[#111827] text-slate-400'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Density Rings {showHeatmapRings ? 'On' : 'Off'}
          </button>
          <button
            onClick={() => setPollingActive((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              pollingActive
                ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300'
                : 'border-slate-700 bg-[#111827] text-slate-400'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            Polling {pollingActive ? 'Active' : 'Paused'}
          </button>
          <button
            onClick={fetchNodes}
            aria-label="Refresh global node latency now"
            className="p-2 rounded-md border border-slate-700 bg-[#111827] text-slate-300 hover:text-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Places Search Bar */}
      <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search real cultural venues or esports arenas via Places API (e.g., cultural museums in Brussels)..."
            className="w-full pl-9 pr-3 py-2.5 text-sm bg-[#111827] border border-slate-700 rounded-md text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-400"
          />
        </div>
        <button
          type="submit"
          disabled={searchLoading || !searchInput.trim()}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-medium text-slate-950 bg-sky-400 hover:bg-sky-300 disabled:bg-slate-700 disabled:text-slate-400 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          {searchLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
          Search Places
        </button>
      </form>

      {searchError && (
        <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-md px-3 py-2">
          {searchError}
        </div>
      )}

      {/* Map + 3D Radar Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-7 rounded-lg overflow-hidden border border-slate-800 bg-[#111827] min-h-[420px]">
          {apiKey ? (
            <APIProvider apiKey={apiKey} language="en" region="US">
              <div className="w-full h-[420px] xl:h-full min-h-[420px]">
                <GoogleMap
                  defaultCenter={DEFAULT_CENTER}
                  defaultZoom={4}
                  mapId="DEMO_MAP_ID"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  gestureHandling="greedy"
                  disableDefaultUI={false}
                >
                  <MapSceneOverlay
                    nodes={nodes}
                    searchResults={searchResults}
                    showHeatmapRings={showHeatmapRings}
                    searchQueryTrigger={submittedQuery}
                    onSearchResults={setSearchResults}
                    onSearchError={setSearchError}
                    onSearchLoading={setSearchLoading}
                    onSelectNode={setSelectedNode}
                    selectedNode={selectedNode}
                  />
                </GoogleMap>
              </div>
            </APIProvider>
          ) : (
            <div className="w-full h-[420px] flex flex-col items-center justify-center p-8 text-center">
              <p className="text-sm font-medium text-slate-200">Google Maps API key not yet active</p>
              <p className="text-xs text-slate-400 mt-1 max-w-sm">
                The global AI node latency monitor and 3D cultural affinity radar remain fully interactive below.
              </p>
            </div>
          )}
        </div>

        <div className="xl:col-span-5 flex flex-col gap-4">
          <RadarPlot3D />
          {searchResults.length > 0 && (
            <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
              <div className="text-xs font-medium text-amber-300 mb-2">Places API (New) Results</div>
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {searchResults.map((p) => (
                  <div key={p.id} className="text-xs border-b border-slate-800/60 pb-2 last:border-b-0 last:pb-0">
                    <div className="font-medium text-slate-100">{p.displayName}</div>
                    <div className="text-slate-400">{p.formattedAddress}</div>
                    {p.rating ? <div className="text-slate-500 font-mono tabular-nums">Rating: {p.rating.toFixed(1)}</div> : null}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Real-time simulated global AI node latency table */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
        <div className="flex flex-wrap items-baseline justify-between gap-2 p-4 border-b border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-100">Global AI Infrastructure Node Monitor</h2>
            <p className="text-xs text-slate-400">Simulated fetch-polling telemetry across EU, NA, and APAC compute hubs</p>
          </div>
          {polledAt && (
            <span className="text-xs font-mono tabular-nums text-slate-500">Last poll {polledAt}</span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-xs font-medium text-slate-400 bg-[#0E1420]">
                <th className="py-3 px-4">Hub</th>
                <th className="py-3 px-4">Provider</th>
                <th className="py-3 px-4">Region</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Latency</th>
                <th className="py-3 px-4 text-right">Availability</th>
                <th className="py-3 px-4 text-right">Load</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-sm">
              {nodes.map((node) => (
                <tr
                  key={node.id}
                  onClick={() => setSelectedNode(node)}
                  className="hover:bg-slate-800/40 cursor-pointer transition-colors"
                >
                  <td className="py-3 px-4 font-medium text-slate-100 whitespace-nowrap">{node.name}</td>
                  <td className="py-3 px-4 text-xs text-slate-400 whitespace-nowrap">{node.provider}</td>
                  <td className="py-3 px-4 text-xs text-slate-400 whitespace-nowrap">{node.region}</td>
                  <td
                    className={`py-3 px-4 text-xs font-medium whitespace-nowrap ${
                      node.status === 'operational'
                        ? 'text-emerald-400'
                        : node.status === 'busy'
                          ? 'text-amber-300'
                          : 'text-rose-400'
                    }`}
                  >
                    {node.status === 'operational' ? 'Operational' : node.status === 'busy' ? 'Busy' : 'Degraded'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200">{node.latencyMs}ms</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300">{node.availability.toFixed(2)}%</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300">{node.utilization}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
