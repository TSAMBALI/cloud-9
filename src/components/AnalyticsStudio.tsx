import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import {
  Download,
  FileText,
  Search,
  ArrowUpDown,
  Database,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Clock,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { GridAggregateStats, GridDataProvenance, GridMatchRecord, ObjectiveType } from '../types';

const VALID_SAMPLE_PAYLOAD = {
  id: 'scrim-import-09',
  seriesId: 'demo-series-2026',
  opponent: 'Team K (Validated Import)',
  tournament: 'Pre-Split Scrim Block',
  patch: '15.4',
  side: 'Blue',
  result: 'Win',
  durationMin: 28.6,
  goldDiff15: 1560,
  drakesControlled: 4,
  grubsControlled: 5,
  baronsControlled: 1,
  firstTowerPct: 100,
  visionScorePerMin: 2.48,
  macroRating: 86,
  objectiveTimeline: [
    { minute: 6.1, type: 'VoidGrub', team: 'Blue', note: 'Secured opening 3 Void Grubs on mid priority' },
    { minute: 8.7, type: 'Dragon', team: 'Blue', note: 'Infernal Drake uncontested' },
    { minute: 11.5, type: 'VoidGrub', team: 'Blue', note: '2 Grubs traded cleanly' },
    { minute: 13.4, type: 'FirstTower', team: 'Blue', note: 'Top outer turret cracked early' },
    { minute: 15.6, type: 'RiftHerald', team: 'Blue', note: 'Herald used for mid inner pressure' },
    { minute: 22.9, type: 'Baron', team: 'Blue', note: 'Clean river vision setup into Baron' },
  ],
};

const MALFORMED_SAMPLE_PAYLOAD = {
  id: 'bad id with spaces!',
  opponent: '',
  tournament: 'Broken Feed',
  patch: '15.4',
  side: 'Purple',
  result: 'Draw',
  durationMin: 2,
  goldDiff15: 99999,
  drakesControlled: 12,
  grubsControlled: 9,
  baronsControlled: -1,
  firstTowerPct: 150,
  visionScorePerMin: 12.5,
  macroRating: 140,
  objectiveTimeline: [{ minute: 240, type: 'NexusLaser', team: 'Green' }],
};

function formatMatchTime(minute: number): string {
  const whole = Math.floor(minute);
  const secs = Math.round((minute - whole) * 60);
  const mm = String(whole).padStart(2, '0');
  const ss = String(secs === 60 ? 0 : secs).padStart(2, '0');
  return `${mm}:${ss}`;
}

function formatProvenanceLabel(p: GridDataProvenance): string {
  if (p === 'grid_live') return 'GRID Live';
  if (p === 'validated_import') return 'Validated Import';
  return 'Illustrative Sample';
}

function formatObjectiveLabel(type: ObjectiveType): string {
  if (type === 'VoidGrub') return 'Void Grub';
  if (type === 'RiftHerald') return 'Rift Herald';
  if (type === 'FirstTower') return 'First Tower';
  if (type === 'ElderDragon') return 'Elder Dragon';
  return type;
}

function csvSafeCell(value: string | number): string {
  const str = String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (neutralized.includes(',') || neutralized.includes('"') || neutralized.includes('\n')) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export const AnalyticsStudio: React.FC = () => {
  const [matches, setMatches] = useState<GridMatchRecord[]>([]);
  const [aggregates, setAggregates] = useState<GridAggregateStats | null>(null);
  const [gridConfigured, setGridConfigured] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [sideFilter, setSideFilter] = useState<'All' | 'Blue' | 'Red'>('All');
  const [resultFilter, setResultFilter] = useState<'All' | 'Win' | 'Loss'>('All');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'macroRating' | 'goldDiff15' | 'durationMin'>('macroRating');
  const [sortAsc, setSortAsc] = useState(false);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);

  // GRID ingestion panel state
  const [showIngestPanel, setShowIngestPanel] = useState(true);
  const [seriesIdInput, setSeriesIdInput] = useState('');
  const [liveLoading, setLiveLoading] = useState(false);
  const [payloadText, setPayloadText] = useState(() => JSON.stringify(VALID_SAMPLE_PAYLOAD, null, 2));
  const [ingestLoading, setIngestLoading] = useState(false);
  const [ingestFeedback, setIngestFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
    details?: string[];
  } | null>(null);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch('/api/grid/history');
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} loading historical match store.`);
      }
      const data = await res.json();
      const loaded: GridMatchRecord[] = Array.isArray(data.matches) ? data.matches : [];
      setMatches(loaded);
      setAggregates(data.aggregates ?? null);
      setUpdatedAt(typeof data.updatedAt === 'string' ? data.updatedAt : null);
      setGridConfigured(Boolean(data.gridConfigured));
      setSelectedMatchId((prev) => (prev && loaded.some((m) => m.id === prev) ? prev : loaded[0]?.id ?? null));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load match repository.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const filteredMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matches
      .filter((m) => {
        if (sideFilter !== 'All' && m.side !== sideFilter) return false;
        if (resultFilter !== 'All' && m.result !== resultFilter) return false;
        if (
          q &&
          !m.opponent.toLowerCase().includes(q) &&
          !m.tournament.toLowerCase().includes(q) &&
          !m.patch.toLowerCase().includes(q) &&
          !m.id.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => (sortAsc ? a[sortBy] - b[sortBy] : b[sortBy] - a[sortBy]));
  }, [matches, sideFilter, resultFilter, query, sortBy, sortAsc]);

  const selectedMatch = useMemo(() => {
    return (
      filteredMatches.find((m) => m.id === selectedMatchId) ??
      matches.find((m) => m.id === selectedMatchId) ??
      filteredMatches[0] ??
      matches[0] ??
      null
    );
  }, [filteredMatches, matches, selectedMatchId]);

  const stats = useMemo(() => {
    const list = filteredMatches.length > 0 ? filteredMatches : matches;
    if (list.length === 0) {
      return { count: 0, winPct: 0, avgGold: 0, avgDrakes: '0.0', avgVision: '0.00', blueWr: 0, redWr: 0 };
    }
    const wins = list.filter((m) => m.result === 'Win').length;
    const blue = list.filter((m) => m.side === 'Blue');
    const red = list.filter((m) => m.side === 'Red');
    const blueWr = blue.length ? Math.round((blue.filter((m) => m.result === 'Win').length / blue.length) * 100) : 0;
    const redWr = red.length ? Math.round((red.filter((m) => m.result === 'Win').length / red.length) * 100) : 0;
    const avgGold = Math.round(list.reduce((s, m) => s + m.goldDiff15, 0) / list.length);
    const avgDrakes = (list.reduce((s, m) => s + m.drakesControlled, 0) / list.length).toFixed(1);
    const avgVision = (list.reduce((s, m) => s + m.visionScorePerMin, 0) / list.length).toFixed(2);
    const winPct = Math.round((wins / list.length) * 100);
    return { count: list.length, winPct, avgGold, avgDrakes, avgVision, blueWr, redWr };
  }, [filteredMatches, matches]);

  const chartData = useMemo(() => {
    const source = filteredMatches.length > 0 ? filteredMatches : matches;
    return source.map((m, idx) => {
      const drakeShare = Math.min(100, Math.round((m.drakesControlled / 4) * 50));
      const grubShare = Math.min(100, Math.round((m.grubsControlled / 6) * 30));
      const baronShare = Math.min(100, m.baronsControlled > 0 ? 20 : 0);
      return {
        game: `G${idx + 1}`,
        opponent: m.opponent,
        goldDiff15: m.goldDiff15,
        objControlPct: Math.min(100, drakeShare + grubShare + baronShare),
        macroScore: m.macroRating,
      };
    });
  }, [filteredMatches, matches]);

  const provenanceCounts = useMemo(() => {
    const counts: Record<GridDataProvenance, number> = {
      grid_live: 0,
      validated_import: 0,
      illustrative_sample: 0,
    };
    for (const m of matches) {
      counts[m.provenance] = (counts[m.provenance] ?? 0) + 1;
    }
    return counts;
  }, [matches]);

  const toggleSort = (field: 'macroRating' | 'goldDiff15' | 'durationMin') => {
    if (sortBy === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortBy(field);
      setSortAsc(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'ID',
      'Opponent',
      'Tournament',
      'Patch',
      'Side',
      'Result',
      'DurationMin',
      'GD15',
      'Drakes',
      'Grubs',
      'Barons',
      'FirstTowerPct',
      'VisionPerMin',
      'MacroRating',
      'Provenance',
    ];
    const rows = filteredMatches.map((m) =>
      [
        m.id,
        m.opponent,
        m.tournament,
        m.patch,
        m.side,
        m.result,
        m.durationMin,
        m.goldDiff15,
        m.drakesControlled,
        m.grubsControlled,
        m.baronsControlled,
        m.firstTowerPct,
        m.visionScorePerMin,
        m.macroRating,
        m.provenance,
      ]
        .map(csvSafeCell)
        .join(',')
    );
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'llm_agent_suite_macro_scouting.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = () => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const generatedAt = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';

    // Header band
    doc.setFillColor(11, 15, 23);
    doc.rect(0, 0, pageWidth, 88, 'F');
    doc.setTextColor(56, 189, 248);
    doc.setFontSize(9);
    doc.text('LLM_AGENT_SUITE  |  CATEGORY 2 — LOL MACRO SCOUTING & DRAFT MANAGEMENT', 40, 28);
    doc.setTextColor(248, 250, 252);
    doc.setFontSize(18);
    doc.text('Macro Scouting & Objective Timeline Report', 40, 52);
    doc.setTextColor(148, 163, 184);
    doc.setFontSize(8.5);
    doc.text(`Generated: ${generatedAt}   |   Filters: Side=${sideFilter}, Result=${resultFilter}${query ? `, Query="${query}"` : ''}`, 40, 72);

    // Provenance summary line
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(9);
    doc.text(
      `Data Provenance Breakdown — GRID Live: ${provenanceCounts.grid_live}   |   Validated Import: ${provenanceCounts.validated_import}   |   Illustrative Sample: ${provenanceCounts.illustrative_sample}`,
      40,
      110
    );

    // Summary KPI Table
    autoTable(doc, {
      startY: 122,
      margin: { left: 40, right: 40 },
      head: [['Matches', 'Win Rate', 'Blue WR', 'Red WR', 'Avg GD@15', 'Avg Drakes', 'Vision / Min']],
      body: [[
        String(stats.count),
        `${stats.winPct}%`,
        `${stats.blueWr}%`,
        `${stats.redWr}%`,
        stats.avgGold >= 0 ? `+${stats.avgGold}` : String(stats.avgGold),
        stats.avgDrakes,
        stats.avgVision,
      ]],
      headStyles: { fillColor: [15, 23, 42], textColor: [56, 189, 248], fontSize: 8.5, halign: 'center' },
      bodyStyles: { fontSize: 10, fontStyle: 'bold', halign: 'center', textColor: [15, 23, 42] },
      theme: 'grid',
    });

    const afterKpiY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 170;

    // Match Scouting Table
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Filtered Match Macro Metrics', 40, afterKpiY + 24);

    autoTable(doc, {
      startY: afterKpiY + 32,
      margin: { left: 40, right: 40 },
      head: [['Opponent', 'Tournament', 'Patch', 'Side', 'Out.', 'Dur.', 'GD@15', 'Dr/Gr/Ba', 'Macro', 'Source']],
      body: filteredMatches.map((m) => [
        m.opponent,
        m.tournament,
        m.patch,
        m.side,
        m.result,
        `${m.durationMin.toFixed(1)}m`,
        m.goldDiff15 >= 0 ? `+${m.goldDiff15}` : String(m.goldDiff15),
        `${m.drakesControlled}/${m.grubsControlled}/${m.baronsControlled}`,
        String(m.macroRating),
        formatProvenanceLabel(m.provenance),
      ]),
      headStyles: { fillColor: [15, 23, 42], textColor: [241, 245, 249], fontSize: 7.5 },
      bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59] },
      alternateRowStyles: { fillColor: [241, 245, 249] },
      styles: { cellPadding: 4 },
    });

    const afterMatchesY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 360;

    // Objective Timeline Table for Selected Match
    let timelineStartY = afterMatchesY + 28;
    if (timelineStartY > 680) {
      doc.addPage();
      timelineStartY = 48;
    }

    if (selectedMatch) {
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(
        `Objective Timeline — ${selectedMatch.opponent} (${selectedMatch.side} Side · ${selectedMatch.result} · Patch ${selectedMatch.patch})`,
        40,
        timelineStartY
      );

      const timelineRows =
        selectedMatch.objectiveTimeline.length > 0
          ? selectedMatch.objectiveTimeline.map((ev) => [
              formatMatchTime(ev.minute),
              formatObjectiveLabel(ev.type),
              ev.team,
              ev.note,
            ])
          : [['—', 'No events recorded', '—', 'Live metadata summary record awaiting event feed enrichment.']];

      autoTable(doc, {
        startY: timelineStartY + 10,
        margin: { left: 40, right: 40 },
        head: [['Time', 'Objective', 'Team', 'Scouting Note']],
        body: timelineRows,
        headStyles: { fillColor: [15, 23, 42], textColor: [56, 189, 248], fontSize: 8 },
        bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
        columnStyles: {
          0: { cellWidth: 48, halign: 'center' },
          1: { cellWidth: 85 },
          2: { cellWidth: 48, halign: 'center' },
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
      });
    }

    // Also include compact timelines for up to 2 additional filtered matches with events if room allows
    const additionalMatches = filteredMatches
      .filter((m) => m.id !== selectedMatch?.id && m.objectiveTimeline.length > 0)
      .slice(0, 2);

    for (const m of additionalMatches) {
      let nextY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 480) + 22;
      if (nextY > 690) {
        doc.addPage();
        nextY = 48;
      }
      doc.setFontSize(9.5);
      doc.setTextColor(51, 65, 85);
      doc.text(`Additional Timeline — ${m.opponent} (${m.side} · ${m.result})`, 40, nextY);
      autoTable(doc, {
        startY: nextY + 8,
        margin: { left: 40, right: 40 },
        head: [['Time', 'Objective', 'Team', 'Note']],
        body: m.objectiveTimeline.map((ev) => [formatMatchTime(ev.minute), formatObjectiveLabel(ev.type), ev.team, ev.note]),
        headStyles: { fillColor: [51, 65, 85], textColor: [248, 250, 252], fontSize: 7.5 },
        bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59] },
        columnStyles: { 0: { cellWidth: 48, halign: 'center' }, 1: { cellWidth: 85 }, 2: { cellWidth: 48, halign: 'center' } },
      });
    }

    // Footer disclaimer on every page
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      const h = doc.internal.pageSize.getHeight();
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        'Advisory coaching document. Illustrative samples and validated imports are explicitly labeled; not an official GRID or Cloud9 endorsement.',
        40,
        h - 22
      );
      doc.text(`Page ${i} of ${pageCount}`, pageWidth - 88, h - 22);
    }

    doc.save(`llm_agent_suite_scouting_report_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const handleIngestLive = async () => {
    const trimmed = seriesIdInput.trim();
    if (!trimmed) {
      setIngestFeedback({ type: 'error', message: 'Enter a valid GRID Series ID (alphanumeric, hyphens, or underscores).' });
      return;
    }
    setLiveLoading(true);
    setIngestFeedback(null);
    try {
      const res = await fetch('/api/grid/ingest/live', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seriesId: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setIngestFeedback({
          type: 'error',
          message: data.error || 'Unable to fetch live GRID series data.',
          details: Array.isArray(data.validationErrors) ? data.validationErrors : undefined,
        });
      } else {
        setMatches(data.matches ?? []);
        setAggregates(data.aggregates ?? null);
        setUpdatedAt(data.updatedAt ?? null);
        setIngestFeedback({
          type: 'success',
          message: `Ingested ${data.ingested} live GRID record (${data.added} added, ${data.updated} updated).`,
        });
      }
    } catch (err) {
      setIngestFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Network error calling GRID live connector.',
      });
    } finally {
      setLiveLoading(false);
    }
  };

  const handleIngestPayload = async () => {
    setIngestFeedback(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(payloadText);
    } catch {
      setIngestFeedback({
        type: 'error',
        message: 'Invalid JSON syntax. Fix brackets, quotes, or trailing commas before validating.',
      });
      return;
    }

    setIngestLoading(true);
    try {
      const res = await fetch('/api/grid/ingest/payload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed),
      });
      const data = await res.json();
      if (!res.ok) {
        setIngestFeedback({
          type: 'error',
          message: data.error || 'Payload failed schema validation.',
          details: Array.isArray(data.errors) ? data.errors : undefined,
        });
      } else {
        const updatedList: GridMatchRecord[] = Array.isArray(data.matches) ? data.matches : [];
        setMatches(updatedList);
        setAggregates(data.aggregates ?? null);
        setUpdatedAt(data.updatedAt ?? null);
        if (parsed && typeof parsed === 'object' && 'id' in parsed && typeof (parsed as { id?: unknown }).id === 'string') {
          setSelectedMatchId((parsed as { id: string }).id);
        }
        setIngestFeedback({
          type: 'success',
          message: `Validated & persisted ${data.ingested} match record${data.ingested === 1 ? '' : 's'} (${data.added} added, ${data.updated} updated) as validated_import.`,
        });
      }
    } catch (err) {
      setIngestFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Network error sending payload for validation.',
      });
    } finally {
      setIngestLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between border-b border-slate-800 pb-6">
        <div>
          <p className="text-xs font-medium text-sky-400">Category 2 · LoL Macro Scouting</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-50">
            Championship Analytics Studio
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Pre-match objective control, chronological event timelines, and validated GRID ingestion pipeline backed by{' '}
            <span className="text-slate-200 font-mono text-xs">data/grid_history.json</span>.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={fetchHistory}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-300 bg-[#111827] hover:bg-slate-800 border border-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={handleExportCsv}
            disabled={filteredMatches.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#111827] hover:bg-slate-800 disabled:opacity-50 border border-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            onClick={handleExportPdf}
            disabled={filteredMatches.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-950 bg-sky-400 hover:bg-sky-300 disabled:bg-slate-700 disabled:text-slate-400 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5" />
            Export PDF Report
          </button>
        </div>
      </div>

      {loadError && (
        <div className="flex items-start gap-2.5 p-4 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          <div className="text-xs text-slate-400">Filtered Win Rate</div>
          <div className="mt-2 text-2xl font-semibold text-slate-50 font-mono tabular-nums">{stats.winPct}%</div>
          <div className="mt-1 text-xs text-slate-500">
            {stats.count} matches · Blue {stats.blueWr}% / Red {stats.redWr}%
          </div>
        </div>
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          <div className="text-xs text-slate-400">Average Gold Diff @15</div>
          <div className={`mt-2 text-2xl font-semibold font-mono tabular-nums ${stats.avgGold >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {stats.avgGold >= 0 ? `+${stats.avgGold}` : stats.avgGold}
          </div>
          <div className="mt-1 text-xs text-slate-500">Early lane &amp; skirmish delta</div>
        </div>
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          <div className="text-xs text-slate-400">Drakes Controlled</div>
          <div className="mt-2 text-2xl font-semibold text-slate-50 font-mono tabular-nums">{stats.avgDrakes}</div>
          <div className="mt-1 text-xs text-slate-500">
            {aggregates ? `Avg Grubs ${aggregates.avgGrubs} · Barons ${aggregates.avgBarons}` : 'Average per filtered game'}
          </div>
        </div>
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          <div className="text-xs text-slate-400">Vision Score / Min</div>
          <div className="mt-2 text-2xl font-semibold text-slate-50 font-mono tabular-nums">{stats.avgVision}</div>
          <div className="mt-1 text-xs text-slate-500">
            {aggregates ? `First Tower ${aggregates.firstTowerRatePct}%` : 'Team-wide ward pacing'}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-100">Gold Differential at 15 Minutes</h2>
            <p className="text-xs text-slate-400">Live series derived from active repository filter</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="gdGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#38BDF8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="game" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', fontSize: 12, borderRadius: 8 }}
                  labelStyle={{ color: '#E2E8F0' }}
                />
                <ReferenceLine y={0} stroke="rgba(148,163,184,0.4)" />
                <Area type="monotone" dataKey="goldDiff15" name="GD@15" stroke="#38BDF8" strokeWidth={2} fill="url(#gdGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-100">Objective Control vs Macro Index</h2>
            <p className="text-xs text-slate-400">Weighted Drakes / Grubs / Barons control (0–100 scale)</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="game" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} domain={[0, 100]} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', fontSize: 12, borderRadius: 8 }}
                  labelStyle={{ color: '#E2E8F0' }}
                />
                <Bar dataKey="objControlPct" name="Objective Control %" fill="#10B981" radius={[3, 3, 0, 0]} />
                <Bar dataKey="macroScore" name="Macro Index" fill="#38BDF8" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Match Table + Objective Timeline */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between p-4 border-b border-slate-800">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter opponent, block, patch, or ID..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-[#0B0F17] border border-slate-700 rounded-md text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1 p-1 bg-[#0B0F17] border border-slate-800 rounded-md">
                {(['All', 'Blue', 'Red'] as const).map((side) => (
                  <button
                    key={side}
                    onClick={() => setSideFilter(side)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                      sideFilter === side ? 'bg-slate-800 text-slate-50' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {side}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 p-1 bg-[#0B0F17] border border-slate-800 rounded-md">
                {(['All', 'Win', 'Loss'] as const).map((res) => (
                  <button
                    key={res}
                    onClick={() => setResultFilter(res)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                      resultFilter === res ? 'bg-slate-800 text-slate-50' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {res}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs font-medium text-slate-400 bg-[#0E1420]">
                  <th className="py-3 px-4">Match</th>
                  <th className="py-3 px-3">Side</th>
                  <th className="py-3 px-3">Outcome</th>
                  <th className="py-3 px-3 text-right">
                    <button onClick={() => toggleSort('durationMin')} className="inline-flex items-center gap-1 hover:text-slate-200">
                      Dur. <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-3 text-right">
                    <button onClick={() => toggleSort('goldDiff15')} className="inline-flex items-center gap-1 hover:text-slate-200">
                      GD@15 <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-3 text-right">Dr / Gr</th>
                  <th className="py-3 px-3 text-right">
                    <button onClick={() => toggleSort('macroRating')} className="inline-flex items-center gap-1 hover:text-slate-200">
                      Macro <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400 text-xs">
                      Loading match repository...
                    </td>
                  </tr>
                ) : filteredMatches.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400 text-xs">
                      No matches match the current filters.
                    </td>
                  </tr>
                ) : (
                  filteredMatches.map((m) => {
                    const isSelected = selectedMatch?.id === m.id;
                    return (
                      <tr
                        key={m.id}
                        onClick={() => setSelectedMatchId(m.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-sky-500/10' : 'hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-100 whitespace-nowrap">{m.opponent}</div>
                          <div className="text-xs text-slate-500 whitespace-nowrap">
                            {m.tournament} · Patch {m.patch}
                          </div>
                        </td>
                        <td className={`py-3 px-3 text-xs font-medium whitespace-nowrap ${m.side === 'Blue' ? 'text-sky-400' : 'text-rose-400'}`}>
                          {m.side}
                        </td>
                        <td className={`py-3 px-3 text-xs font-medium whitespace-nowrap ${m.result === 'Win' ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {m.result}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-300">
                          {m.durationMin.toFixed(1)}m
                        </td>
                        <td className={`py-3 px-3 text-right font-mono tabular-nums text-xs ${m.goldDiff15 >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {m.goldDiff15 >= 0 ? `+${m.goldDiff15}` : m.goldDiff15}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-300">
                          {m.drakesControlled} / {m.grubsControlled}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-100">
                          {m.macroRating}
                        </td>
                        <td
                          className={`py-3 px-4 text-right text-xs whitespace-nowrap ${
                            m.provenance === 'grid_live'
                              ? 'text-emerald-400'
                              : m.provenance === 'validated_import'
                                ? 'text-sky-400'
                                : 'text-slate-500'
                          }`}
                        >
                          {formatProvenanceLabel(m.provenance)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Selected Match Objective Timeline */}
        <div className="xl:col-span-4 bg-[#111827] border border-slate-800 rounded-lg p-5 flex flex-col">
          <div className="border-b border-slate-800 pb-3 mb-4">
            <div className="flex items-center gap-2 text-xs font-medium text-sky-400">
              <Clock className="w-3.5 h-3.5" />
              <span>Objective Timeline</span>
            </div>
            <h2 className="mt-1 text-base font-semibold text-slate-100 truncate">
              {selectedMatch ? selectedMatch.opponent : 'Select a match'}
            </h2>
            {selectedMatch && (
              <p className="text-xs text-slate-400 mt-0.5">
                {selectedMatch.side} Side · {selectedMatch.result} · {selectedMatch.durationMin.toFixed(1)}m ·{' '}
                {formatProvenanceLabel(selectedMatch.provenance)}
              </p>
            )}
          </div>

          {!selectedMatch || selectedMatch.objectiveTimeline.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-center py-8 text-xs text-slate-500">
              No chronological objective events recorded for this match yet. Select another row or ingest a match JSON with an{' '}
              <span className="font-mono text-slate-400 mx-1">objectiveTimeline</span> array.
            </div>
          ) : (
            <ol className="space-y-3 overflow-y-auto max-h-96 pr-1">
              {selectedMatch.objectiveTimeline.map((ev, idx) => (
                <li
                  key={`${selectedMatch.id}-ev-${idx}`}
                  className="flex items-start gap-3 p-2.5 rounded-md bg-[#0B0F17] border border-slate-800"
                >
                  <span className="font-mono tabular-nums text-xs font-medium text-slate-200 pt-0.5 shrink-0 w-11">
                    {formatMatchTime(ev.minute)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-100">{formatObjectiveLabel(ev.type)}</span>
                      <span className={`text-xs font-medium ${ev.team === 'Blue' ? 'text-sky-400' : 'text-rose-400'}`}>
                        {ev.team}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{ev.note}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>

      {/* GRID Esports Data Ingestion & Validation Pipeline */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
        <button
          onClick={() => setShowIngestPanel((v) => !v)}
          className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-slate-800/30 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <Database className="w-4 h-4 text-sky-400 shrink-0" />
            <div>
              <h2 className="text-base font-semibold text-slate-100">GRID Esports Data Ingestion Pipeline</h2>
              <p className="text-xs text-slate-400">
                {gridConfigured ? 'GRID_API_KEY active on server' : 'GRID_API_KEY unset (server-side only)'} ·{' '}
                {matches.length} stored ({provenanceCounts.grid_live} live, {provenanceCounts.validated_import} imported,{' '}
                {provenanceCounts.illustrative_sample} sample)
                {updatedAt ? ` · Updated ${updatedAt.slice(11, 19)} UTC` : ''}
              </p>
            </div>
          </div>
          {showIngestPanel ? (
            <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
          )}
        </button>

        {showIngestPanel && (
          <div className="border-t border-slate-800 p-5 space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Live Series Fetch */}
              <div className="lg:col-span-5 space-y-3">
                <div className="text-xs font-medium text-slate-200">1. Official GRID GraphQL Connector</div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Fetches series metadata server-side via <span className="font-mono text-slate-300">api-op.grid.gg</span> using{' '}
                  <span className="font-mono text-slate-300">GRID_API_KEY</span> from server secrets with HTTPS host allowlist and strict payload validation.
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={seriesIdInput}
                    onChange={(e) => setSeriesIdInput(e.target.value)}
                    placeholder="GRID Series ID (e.g. 2749102)"
                    className="flex-1 px-3 py-2 text-xs font-mono bg-[#0B0F17] border border-slate-700 rounded-md text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-400"
                  />
                  <button
                    onClick={handleIngestLive}
                    disabled={liveLoading}
                    className="px-3.5 py-2 text-xs font-medium text-slate-950 bg-sky-400 hover:bg-sky-300 disabled:bg-slate-700 disabled:text-slate-400 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    {liveLoading ? 'Fetching...' : 'Fetch Live Series'}
                  </button>
                </div>
                <div className="text-xs text-slate-500">
                  {gridConfigured
                    ? 'Server credential detected. Live series records are tagged grid_live.'
                    : 'No GRID_API_KEY configured in Settings > Secrets. Use the deterministic JSON validator on the right to test ingestion and persistence.'}
                </div>
              </div>

              {/* JSON Payload Validation & Ingestion */}
              <div className="lg:col-span-7 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-medium text-slate-200">2. Match Payload Schema Validator &amp; Importer</div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setPayloadText(JSON.stringify(VALID_SAMPLE_PAYLOAD, null, 2));
                        setIngestFeedback(null);
                      }}
                      className="px-2.5 py-1 text-xs text-slate-300 bg-[#0B0F17] hover:bg-slate-800 border border-slate-700 rounded transition-colors"
                    >
                      Load Valid Sample
                    </button>
                    <button
                      onClick={() => {
                        setPayloadText(JSON.stringify(MALFORMED_SAMPLE_PAYLOAD, null, 2));
                        setIngestFeedback(null);
                      }}
                      className="px-2.5 py-1 text-xs text-amber-300 bg-[#0B0F17] hover:bg-slate-800 border border-amber-500/40 rounded transition-colors"
                    >
                      Load Malformed Test
                    </button>
                  </div>
                </div>
                <textarea
                  rows={8}
                  value={payloadText}
                  onChange={(e) => setPayloadText(e.target.value)}
                  className="w-full p-3 text-xs font-mono bg-[#0B0F17] border border-slate-700 rounded-md text-emerald-200 focus:outline-none focus:border-sky-400"
                />
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">
                    Accepts a match object or <span className="font-mono">{'{ "matches": [...] }'}</span> (max 50). Always tagged{' '}
                    <span className="font-mono text-sky-400">validated_import</span> by server.
                  </span>
                  <button
                    onClick={handleIngestPayload}
                    disabled={ingestLoading}
                    className="px-4 py-2 text-xs font-medium text-slate-950 bg-emerald-400 hover:bg-emerald-300 disabled:bg-slate-700 disabled:text-slate-400 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    {ingestLoading ? 'Validating...' : 'Validate & Ingest'}
                  </button>
                </div>
              </div>
            </div>

            {ingestFeedback && (
              <div
                className={`p-4 rounded-md border text-xs space-y-2 ${
                  ingestFeedback.type === 'success'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                }`}
              >
                <div className="flex items-start gap-2 font-medium">
                  {ingestFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{ingestFeedback.message}</span>
                </div>
                {ingestFeedback.details && ingestFeedback.details.length > 0 && (
                  <ul className="list-disc pl-6 space-y-1 font-mono text-[11px] text-rose-100/90">
                    {ingestFeedback.details.slice(0, 12).map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                    {ingestFeedback.details.length > 12 && (
                      <li>…and {ingestFeedback.details.length - 12} more validation error(s).</li>
                    )}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <p className="text-xs text-slate-500">
        Scientific note: Illustrative samples are clearly labeled separately from validated JSON imports and live GRID records. PDF reports embed the active filter summary, macro KPIs, and chronological objective timelines directly inside the browser with no popup windows.
      </p>
    </div>
  );
};
