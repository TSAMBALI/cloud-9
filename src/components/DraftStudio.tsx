import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
  Legend,
  Tooltip,
} from 'recharts';
import {
  Lock,
  RotateCcw,
  Loader2,
  ShieldAlert,
  CheckCircle2,
  Play,
  Pause,
  SkipForward,
  Timer,
  Volume2,
  VolumeX,
  SlidersHorizontal,
} from 'lucide-react';
import { CHAMPIONS } from '../data/suiteData';
import type { Champion, DraftEvaluationResult, Role } from '../types';

interface DraftStudioProps {
  customInstructions: string;
}

type DraftSide = 'blue' | 'red';
type ActionMode = 'pick' | 'ban';

interface GameDraftState {
  bluePicks: string[];
  redPicks: string[];
  blueBans: string[];
  redBans: string[];
}

interface DraftPhase {
  label: string;
  mode: ActionMode;
  side: DraftSide;
}

const DRAFT_PHASES: DraftPhase[] = [
  { label: 'Ban Phase 1 · Blue', mode: 'ban', side: 'blue' },
  { label: 'Ban Phase 1 · Red', mode: 'ban', side: 'red' },
  { label: 'Pick Phase 1 · Blue', mode: 'pick', side: 'blue' },
  { label: 'Pick Phase 1 · Red', mode: 'pick', side: 'red' },
  { label: 'Ban Phase 2 · Red', mode: 'ban', side: 'red' },
  { label: 'Ban Phase 2 · Blue', mode: 'ban', side: 'blue' },
  { label: 'Pick Phase 2 · Red', mode: 'pick', side: 'red' },
  { label: 'Pick Phase 2 · Blue', mode: 'pick', side: 'blue' },
];

const EMPTY_GAME = (): GameDraftState => ({
  bluePicks: [],
  redPicks: [],
  blueBans: [],
  redBans: [],
});

const ROLES: ('All' | Role)[] = ['All', 'Top', 'Jungle', 'Mid', 'ADC', 'Support'];

function computeTeamProfile(ids: string[]) {
  const picks = ids.map((id) => CHAMPIONS.find((c) => c.id === id)).filter((c): c is Champion => Boolean(c));
  if (picks.length === 0) {
    return { engage: 0, poke: 0, scaling: 0, waveclear: 0, objectiveDps: 0, earlyPressure: 0 };
  }
  const avg = (fn: (c: Champion) => number) => Math.round(picks.reduce((s, c) => s + fn(c), 0) / picks.length);
  return {
    engage: avg((c) => c.engage),
    poke: avg((c) => c.poke),
    scaling: avg((c) => c.scaling),
    waveclear: avg((c) => c.waveclear),
    objectiveDps: avg((c) => c.objectiveDps),
    earlyPressure: avg((c) => c.earlyPressure),
  };
}

function playBeep(frequency: number, durationSec: number, gainPeak = 0.08) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(gainPeak, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationSec + 0.03);
    setTimeout(() => {
      ctx.close().catch(() => undefined);
    }, Math.ceil((durationSec + 0.1) * 1000));
  } catch {
    // Web Audio unavailable or blocked by autoplay policy
  }
}

export const DraftStudio: React.FC<DraftStudioProps> = ({ customInstructions }) => {
  const [activeGame, setActiveGame] = useState<number>(1);
  const [fearlessEnabled, setFearlessEnabled] = useState<boolean>(true);
  const [games, setGames] = useState<Record<number, GameDraftState>>({
    1: {
      bluePicks: ['ksante', 'sejuani', 'azir', 'varus', 'nautilus'],
      redPicks: ['rumble', 'lee_sin', 'ori', 'kaisa', 'rell'],
      blueBans: ['renekton', 'vi', 'jinx'],
      redBans: ['maokai', 'tristana', 'rakan'],
    },
    2: EMPTY_GAME(),
    3: EMPTY_GAME(),
  });
  const [targetSide, setTargetSide] = useState<DraftSide>('blue');
  const [actionMode, setActionMode] = useState<ActionMode>('pick');
  const [roleFilter, setRoleFilter] = useState<'All' | Role>('All');
  const [evalResult, setEvalResult] = useState<DraftEvaluationResult | null>(null);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [evaluating, setEvaluating] = useState(false);

  // Pick-and-ban countdown timer state (Fearless Draft enforcement)
  const [pickDurationSec, setPickDurationSec] = useState<number>(30);
  const [banDurationSec, setBanDurationSec] = useState<number>(20);
  const [reserveDurationSec, setReserveDurationSec] = useState<number>(60);
  const [chimeEnabled, setChimeEnabled] = useState<boolean>(true);
  const [showTimerSettings, setShowTimerSettings] = useState<boolean>(false);

  const [phaseIndex, setPhaseIndex] = useState<number>(0);
  const [clock, setClock] = useState<{
    secondsLeft: number;
    reserveBlue: number;
    reserveRed: number;
    running: boolean;
    expired: boolean;
  }>({
    secondsLeft: 20,
    reserveBlue: 60,
    reserveRed: 60,
    running: false,
    expired: false,
  });
  const lastWarningSecRef = useRef<number | null>(null);

  const secondsLeft = clock.secondsLeft;
  const reserveBank = { blue: clock.reserveBlue, red: clock.reserveRed };
  const timerRunning = clock.running;
  const timerExpired = clock.expired;

  const isDraftLocked = phaseIndex >= DRAFT_PHASES.length;
  const activePhase = isDraftLocked ? null : DRAFT_PHASES[phaseIndex];
  const phaseBaseDuration = activePhase ? (activePhase.mode === 'pick' ? pickDurationSec : banDurationSec) : 0;

  const current = games[activeGame] ?? EMPTY_GAME();

  const syncPhaseDefaults = useCallback(
    (nextIdx: number) => {
      lastWarningSecRef.current = null;
      if (nextIdx >= DRAFT_PHASES.length) {
        setClock((c) => ({ ...c, secondsLeft: 0, running: false, expired: false }));
        return;
      }
      const nextPhase = DRAFT_PHASES[nextIdx];
      setTargetSide(nextPhase.side);
      setActionMode(nextPhase.mode);
      setClock((c) => ({
        ...c,
        secondsLeft: nextPhase.mode === 'pick' ? pickDurationSec : banDurationSec,
        running: false,
        expired: false,
      }));
    },
    [pickDurationSec, banDurationSec]
  );

  const advancePhase = useCallback(() => {
    setPhaseIndex((prev) => {
      const next = Math.min(DRAFT_PHASES.length, prev + 1);
      syncPhaseDefaults(next);
      return next;
    });
  }, [syncPhaseDefaults]);

  const resetCurrentPhase = () => {
    if (!activePhase) return;
    lastWarningSecRef.current = null;
    setClock((c) => ({
      ...c,
      secondsLeft: activePhase.mode === 'pick' ? pickDurationSec : banDurationSec,
      running: false,
      expired: false,
    }));
  };

  const resetTimerSequence = useCallback(() => {
    lastWarningSecRef.current = null;
    setPhaseIndex(0);
    setTargetSide(DRAFT_PHASES[0].side);
    setActionMode(DRAFT_PHASES[0].mode);
    setClock({
      secondsLeft: banDurationSec,
      reserveBlue: reserveDurationSec,
      reserveRed: reserveDurationSec,
      running: false,
      expired: false,
    });
  }, [banDurationSec, reserveDurationSec]);

  useEffect(() => {
    if (!clock.running || !activePhase || clock.expired) return;
    const sideKey = activePhase.side;
    const interval = window.setInterval(() => {
      setClock((prev) => {
        if (!prev.running || prev.expired) return prev;
        if (prev.secondsLeft > 0) {
          return { ...prev, secondsLeft: prev.secondsLeft - 1 };
        }
        const currentBank = sideKey === 'blue' ? prev.reserveBlue : prev.reserveRed;
        if (currentBank > 1) {
          return sideKey === 'blue'
            ? { ...prev, reserveBlue: currentBank - 1 }
            : { ...prev, reserveRed: currentBank - 1 };
        }
        return sideKey === 'blue'
          ? { ...prev, reserveBlue: 0, running: false, expired: true }
          : { ...prev, reserveRed: 0, running: false, expired: true };
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [clock.running, clock.expired, activePhase]);

  useEffect(() => {
    if (!chimeEnabled || !activePhase) return;
    if (clock.expired) {
      if (lastWarningSecRef.current !== -1) {
        lastWarningSecRef.current = -1;
        playBeep(320, 0.35, 0.1);
      }
      return;
    }
    if (!clock.running) return;
    const activeRemaining =
      clock.secondsLeft > 0
        ? clock.secondsLeft
        : activePhase.side === 'blue'
          ? clock.reserveBlue
          : clock.reserveRed;
    if (activeRemaining <= 5 && activeRemaining > 0 && lastWarningSecRef.current !== activeRemaining) {
      lastWarningSecRef.current = activeRemaining;
      playBeep(clock.secondsLeft > 0 ? 660 : 520, 0.08, 0.05);
    }
  }, [chimeEnabled, activePhase, clock.running, clock.expired, clock.secondsLeft, clock.reserveBlue, clock.reserveRed]);

  // Fearless Draft: champions picked in previous games are locked out
  const fearlessLockedIds = useMemo(() => {
    if (!fearlessEnabled) return new Set<string>();
    const locked = new Set<string>();
    for (let g = 1; g < activeGame; g++) {
      const gs = games[g];
      if (!gs) continue;
      gs.bluePicks.forEach((id) => locked.add(id));
      gs.redPicks.forEach((id) => locked.add(id));
    }
    return locked;
  }, [fearlessEnabled, activeGame, games]);

  const currentUsedIds = useMemo(() => {
    return new Set([...current.bluePicks, ...current.redPicks, ...current.blueBans, ...current.redBans]);
  }, [current]);

  const filteredChampions = useMemo(() => {
    return roleFilter === 'All' ? CHAMPIONS : CHAMPIONS.filter((c) => c.role === roleFilter);
  }, [roleFilter]);

  const champById = (id: string) => CHAMPIONS.find((c) => c.id === id);

  const assignChampion = (id: string) => {
    if (fearlessLockedIds.has(id) || currentUsedIds.has(id)) return;
    setGames((prev) => {
      const g = prev[activeGame] ?? EMPTY_GAME();
      const key =
        targetSide === 'blue'
          ? actionMode === 'pick' ? 'bluePicks' : 'blueBans'
          : actionMode === 'pick' ? 'redPicks' : 'redBans';
      if (g[key].length >= 5) return prev;
      return {
        ...prev,
        [activeGame]: { ...g, [key]: [...g[key], id] },
      };
    });
    if (clock.running && activePhase) {
      lastWarningSecRef.current = null;
      setClock((c) => ({
        ...c,
        secondsLeft: activePhase.mode === 'pick' ? pickDurationSec : banDurationSec,
        expired: false,
      }));
    }
    setEvalResult(null);
  };

  const removeSlot = (side: DraftSide, mode: ActionMode, id: string) => {
    setGames((prev) => {
      const g = prev[activeGame] ?? EMPTY_GAME();
      const key =
        side === 'blue'
          ? mode === 'pick' ? 'bluePicks' : 'blueBans'
          : mode === 'pick' ? 'redPicks' : 'redBans';
      return {
        ...prev,
        [activeGame]: { ...g, [key]: g[key].filter((x) => x !== id) },
      };
    });
    setEvalResult(null);
  };

  const resetActiveGame = () => {
    setGames((prev) => ({ ...prev, [activeGame]: EMPTY_GAME() }));
    setEvalResult(null);
    setEvalError(null);
    resetTimerSequence();
  };

  const radarData = useMemo(() => {
    const b = computeTeamProfile(current.bluePicks);
    const r = computeTeamProfile(current.redPicks);
    return [
      { metric: 'Engage', Blue: b.engage, Red: r.engage },
      { metric: 'Poke', Blue: b.poke, Red: r.poke },
      { metric: 'Scaling', Blue: b.scaling, Red: r.scaling },
      { metric: 'Waveclear', Blue: b.waveclear, Red: r.waveclear },
      { metric: 'Obj DPS', Blue: b.objectiveDps, Red: r.objectiveDps },
      { metric: 'Early', Blue: b.earlyPressure, Red: r.earlyPressure },
    ];
  }, [current.bluePicks, current.redPicks]);

  const handleEvaluateDraft = async () => {
    setEvaluating(true);
    setEvalError(null);
    try {
      const res = await fetch('/api/gemini/draft-evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameNumber: activeGame,
          bluePicks: current.bluePicks.map((id) => champById(id)?.name ?? id),
          redPicks: current.redPicks.map((id) => champById(id)?.name ?? id),
          blueBans: current.blueBans.map((id) => champById(id)?.name ?? id),
          redBans: current.redBans.map((id) => champById(id)?.name ?? id),
          fearlessLocked: Array.from(fearlessLockedIds).map((id) => champById(id)?.name ?? id),
          customInstructions,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEvalError(data.error || 'Failed to evaluate draft.');
      } else {
        setEvalResult(data.evaluation);
      }
    } catch (err) {
      setEvalError(err instanceof Error ? err.message : 'Network error calling draft evaluator.');
    } finally {
      setEvaluating(false);
    }
  };

  const progressPct = phaseBaseDuration > 0 ? Math.max(0, Math.min(100, (secondsLeft / phaseBaseDuration) * 100)) : 0;
  const usingReserve = Boolean(activePhase && secondsLeft === 0 && !timerExpired && reserveBank[activePhase.side] > 0);
  const urgencyColor =
    timerExpired || (secondsLeft <= 5 && !isDraftLocked)
      ? 'text-rose-400'
      : secondsLeft <= 10 && !isDraftLocked
        ? 'text-amber-400'
        : 'text-sky-400';
  const barColor =
    timerExpired || (secondsLeft <= 5 && !isDraftLocked)
      ? 'bg-rose-500'
      : secondsLeft <= 10 && !isDraftLocked
        ? 'bg-amber-400'
        : 'bg-sky-400';

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between border-b border-slate-800 pb-6">
        <div>
          <p className="text-xs font-medium text-sky-400">Draft Intelligence Studio</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-50">
            Modular Fearless Draft Organizer
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Manage picks and bans across a Bo3 series with a customizable phase countdown timer. When Fearless Draft mode is enabled, champions picked in earlier games lock out automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#111827] border border-slate-800 rounded-md">
            {[1, 2, 3].map((g) => (
              <button
                key={g}
                onClick={() => {
                  setActiveGame(g);
                  setEvalResult(null);
                  setEvalError(null);
                  resetTimerSequence();
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  activeGame === g ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:text-slate-50'
                }`}
              >
                Game {g}
              </button>
            ))}
          </div>

          <button
            onClick={() => setFearlessEnabled((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              fearlessEnabled
                ? 'border-amber-500/50 bg-amber-500/10 text-amber-300'
                : 'border-slate-700 bg-[#111827] text-slate-400 hover:text-slate-200'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            Fearless {fearlessEnabled ? 'On' : 'Off'}
          </button>

          <button
            onClick={resetActiveGame}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-700 bg-[#111827] text-slate-300 hover:text-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear Game {activeGame}
          </button>
        </div>
      </div>

      {/* Customizable Pick-and-Ban Countdown Timer */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4 min-w-0">
            <div className={`text-4xl font-semibold font-mono tabular-nums tracking-tight ${urgencyColor}`}>
              {isDraftLocked ? 'DONE' : `00:${String(secondsLeft).padStart(2, '0')}`}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-medium text-sky-400">
                <Timer className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isDraftLocked
                    ? 'Series Draft Phase Sequence Complete'
                    : `Game ${activeGame} · Phase ${phaseIndex + 1} of ${DRAFT_PHASES.length}`}
                </span>
              </div>
              <div className="text-sm font-semibold text-slate-100 truncate">
                {activePhase ? activePhase.label : 'Draft Locked'}
                {usingReserve && activePhase && (
                  <span className="ml-2 text-xs font-normal text-amber-400">
                    Using {activePhase.side === 'blue' ? 'Blue' : 'Red'} reserve bank
                  </span>
                )}
              </div>
              <div className="mt-0.5 text-xs text-slate-400 font-mono tabular-nums">
                Reserve Bank — Blue: {reserveBank.blue}s · Red: {reserveBank.red}s
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                if (isDraftLocked) return;
                if (timerExpired) {
                  resetCurrentPhase();
                  return;
                }
                setClock((c) => ({ ...c, running: !c.running }));
              }}
              disabled={isDraftLocked}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-950 bg-sky-400 hover:bg-sky-300 disabled:bg-slate-700 disabled:text-slate-400 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {timerRunning ? 'Pause' : timerExpired ? 'Reset Phase' : 'Start Timer'}
            </button>
            <button
              onClick={resetCurrentPhase}
              disabled={isDraftLocked}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#0B0F17] hover:bg-slate-800 disabled:opacity-50 border border-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Phase
            </button>
            <button
              onClick={advancePhase}
              disabled={isDraftLocked}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#0B0F17] hover:bg-slate-800 disabled:opacity-50 border border-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <SkipForward className="w-3.5 h-3.5" />
              Next Phase
            </button>
            <button
              onClick={() => setChimeEnabled((v) => !v)}
              title={chimeEnabled ? 'Mute warning chime' : 'Enable warning chime'}
              className="p-2 text-slate-300 bg-[#0B0F17] hover:bg-slate-800 border border-slate-700 rounded-md transition-colors"
            >
              {chimeEnabled ? <Volume2 className="w-3.5 h-3.5 text-sky-400" /> : <VolumeX className="w-3.5 h-3.5 text-slate-500" />}
            </button>
            <button
              onClick={() => setShowTimerSettings((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border rounded-md transition-colors whitespace-nowrap shrink-0 ${
                showTimerSettings
                  ? 'border-sky-400/60 bg-sky-500/10 text-sky-300'
                  : 'border-slate-700 bg-[#0B0F17] text-slate-300 hover:text-slate-100'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Configure
            </button>
          </div>
        </div>

        {/* Progress track */}
        <div className="w-full h-1.5 bg-[#0B0F17] rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-500 ${barColor}`}
            style={{ width: `${isDraftLocked ? 100 : progressPct}%` }}
          />
        </div>

        {timerExpired && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-md bg-rose-500/10 border border-rose-500/40 text-xs text-rose-200">
            <div className="flex items-center gap-2 font-medium">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>
                Time Expired — Lock Enforcement: {activePhase?.side === 'blue' ? 'Blue' : 'Red'} Side exhausted primary clock and reserve bank.
              </span>
            </div>
            <button
              onClick={advancePhase}
              className="px-2.5 py-1 text-xs font-medium text-slate-950 bg-rose-400 hover:bg-rose-300 rounded transition-colors"
            >
              Coach Override: Next Phase
            </button>
          </div>
        )}

        {showTimerSettings && (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-3 border-t border-slate-800 text-xs">
            <label className="space-y-1.5">
              <span className="text-slate-400 block">Pick Duration (15–90s)</span>
              <input
                type="number"
                min={15}
                max={90}
                value={pickDurationSec}
                onChange={(e) => {
                  const val = Math.min(90, Math.max(15, Number(e.target.value) || 30));
                  setPickDurationSec(val);
                  if (activePhase?.mode === 'pick' && !timerRunning) setClock((c) => ({ ...c, secondsLeft: val }));
                }}
                className="w-full px-3 py-1.5 font-mono bg-[#0B0F17] border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-slate-400 block">Ban Duration (10–60s)</span>
              <input
                type="number"
                min={10}
                max={60}
                value={banDurationSec}
                onChange={(e) => {
                  const val = Math.min(60, Math.max(10, Number(e.target.value) || 20));
                  setBanDurationSec(val);
                  if (activePhase?.mode === 'ban' && !timerRunning) setClock((c) => ({ ...c, secondsLeft: val }));
                }}
                className="w-full px-3 py-1.5 font-mono bg-[#0B0F17] border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-slate-400 block">Reserve Bank / Side (0–120s)</span>
              <input
                type="number"
                min={0}
                max={120}
                value={reserveDurationSec}
                onChange={(e) => {
                  const val = Math.min(120, Math.max(0, Number(e.target.value) || 0));
                  setReserveDurationSec(val);
                  if (!timerRunning) setClock((c) => ({ ...c, reserveBlue: val, reserveRed: val }));
                }}
                className="w-full px-3 py-1.5 font-mono bg-[#0B0F17] border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </label>
            <div className="flex items-end">
              <button
                onClick={resetTimerSequence}
                className="w-full px-3 py-1.5 font-medium text-slate-200 bg-[#0B0F17] hover:bg-slate-800 border border-slate-700 rounded-md transition-colors"
              >
                Reset Full Sequence
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Fearless locked notice */}
      {fearlessEnabled && fearlessLockedIds.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-lg bg-[#111827] border border-amber-500/30 text-xs">
          <div className="flex items-center gap-2 text-amber-300 font-medium">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>{fearlessLockedIds.size} champions locked from previous games</span>
          </div>
          <div className="text-slate-400">
            {Array.from(fearlessLockedIds).map((id) => champById(id)?.name ?? id).join(' · ')}
          </div>
        </div>
      )}

      {/* Draft Board + Composition Radar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Blue Side */}
          <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-base font-semibold text-sky-400">Blue Side</h2>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {current.bluePicks.length}/5 picks · {current.blueBans.length}/5 bans
              </span>
            </div>
            <div>
              <div className="text-xs text-slate-500 mb-2">Picks (click to remove)</div>
              <div className="space-y-1.5">
                {Array.from({ length: 5 }).map((_, i) => {
                  const id = current.bluePicks[i];
                  const champ = id ? champById(id) : null;
                  return (
                    <button
                      key={`bp-${i}`}
                      onClick={() => id && removeSlot('blue', 'pick', id)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-md border text-sm transition-colors ${
                        champ
                          ? 'bg-sky-500/10 border-sky-500/30 text-slate-100 hover:bg-sky-500/20'
                          : 'bg-[#0B0F17] border-slate-800 text-slate-600 cursor-default'
                      }`}
                    >
                      <span>{champ ? champ.name : `Open pick slot ${i + 1}`}</span>
                      {champ && <span className="text-xs text-slate-400">{champ.role} · {champ.damageType}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 mb-2">Bans</div>
              <div className="flex flex-wrap gap-1.5">
                {current.blueBans.length === 0 ? (
                  <span className="text-xs text-slate-600">No bans assigned</span>
                ) : (
                  current.blueBans.map((id) => (
                    <button
                      key={id}
                      onClick={() => removeSlot('blue', 'ban', id)}
                      className="px-2.5 py-1 text-xs rounded bg-slate-800 text-slate-300 hover:bg-rose-500/20 hover:text-rose-200 transition-colors"
                    >
                      {champById(id)?.name ?? id} ×
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Red Side */}
          <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-base font-semibold text-rose-400">Red Side</h2>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {current.redPicks.length}/5 picks · {current.redBans.length}/5 bans
              </span>
            </div>
            <div>
              <div className="text-xs text-slate-500 mb-2">Picks (click to remove)</div>
              <div className="space-y-1.5">
                {Array.from({ length: 5 }).map((_, i) => {
                  const id = current.redPicks[i];
                  const champ = id ? champById(id) : null;
                  return (
                    <button
                      key={`rp-${i}`}
                      onClick={() => id && removeSlot('red', 'pick', id)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-md border text-sm transition-colors ${
                        champ
                          ? 'bg-rose-500/10 border-rose-500/30 text-slate-100 hover:bg-rose-500/20'
                          : 'bg-[#0B0F17] border-slate-800 text-slate-600 cursor-default'
                      }`}
                    >
                      <span>{champ ? champ.name : `Open pick slot ${i + 1}`}</span>
                      {champ && <span className="text-xs text-slate-400">{champ.role} · {champ.damageType}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 mb-2">Bans</div>
              <div className="flex flex-wrap gap-1.5">
                {current.redBans.length === 0 ? (
                  <span className="text-xs text-slate-600">No bans assigned</span>
                ) : (
                  current.redBans.map((id) => (
                    <button
                      key={id}
                      onClick={() => removeSlot('red', 'ban', id)}
                      className="px-2.5 py-1 text-xs rounded bg-slate-800 text-slate-300 hover:bg-rose-500/20 hover:text-rose-200 transition-colors"
                    >
                      {champById(id)?.name ?? id} ×
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Composition Radar */}
        <div className="xl:col-span-5 bg-[#111827] border border-slate-800 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-100">Composition Identity Profile</h2>
            <p className="text-xs text-slate-400">Deterministic 6-axis comparison of selected picks</p>
            <div className="h-64 w-full mt-2">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid stroke="rgba(148,163,184,0.22)" />
                  <PolarAngleAxis dataKey="metric" stroke="#CBD5E1" fontSize={12} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', fontSize: 12, borderRadius: 8 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Radar name="Blue Side" dataKey="Blue" stroke="#38BDF8" fill="#38BDF8" fillOpacity={0.28} />
                  <Radar name="Red Side" dataKey="Red" stroke="#F43F5E" fill="#F43F5E" fillOpacity={0.24} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <button
            onClick={handleEvaluateDraft}
            disabled={evaluating || (current.bluePicks.length === 0 && current.redPicks.length === 0)}
            className="mt-4 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-950 bg-sky-400 hover:bg-sky-300 disabled:bg-slate-700 disabled:text-slate-400 rounded-md transition-colors"
          >
            {evaluating ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            {evaluating ? 'Evaluating draft with Gemini...' : 'Run AI Draft Evaluation'}
          </button>
        </div>
      </div>

      {/* Live Evaluation Output */}
      {evalError && (
        <div className="flex items-start gap-3 p-4 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200">
          <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />
          <div>{evalError}</div>
        </div>
      )}

      {evalResult && (
        <div className="bg-[#111827] border border-sky-500/30 rounded-lg p-6 space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800 pb-3">
            <h3 className="text-base font-semibold text-slate-50">Game {activeGame} Structured Coaching Evaluation</h3>
            <span className="text-xs text-sky-400">Live Gemini structured JSON · Advisory only</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div>
              <div className="text-xs font-medium text-sky-400 mb-1">Blue Side Identity &amp; Spike</div>
              <p className="text-slate-200">{evalResult.blueIdentity}</p>
              <p className="mt-1 text-xs text-slate-400">Power spike: {evalResult.bluePowerSpike}</p>
            </div>
            <div>
              <div className="text-xs font-medium text-rose-400 mb-1">Red Side Identity &amp; Spike</div>
              <p className="text-slate-200">{evalResult.redIdentity}</p>
              <p className="mt-1 text-xs text-slate-400">Power spike: {evalResult.redPowerSpike}</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div>
              <div className="text-xs font-medium text-amber-300 mb-1.5">Key Risks</div>
              <ul className="space-y-1 text-slate-300 list-disc pl-4">
                {evalResult.keyRisks.map((r, i) => <li key={i}>{r}</li>)}
              </ul>
            </div>
            <div>
              <div className="text-xs font-medium text-emerald-300 mb-1.5">Recommended Targets (Fearless-Safe)</div>
              <ul className="space-y-1 text-slate-300 list-disc pl-4">
                {evalResult.recommendedTargets.map((t, i) => <li key={i}>{t}</li>)}
              </ul>
            </div>
          </div>
          <div className="text-sm text-slate-300 border-t border-slate-800 pt-4">
            <span className="font-medium text-slate-100">Macro plan: </span>
            {evalResult.macroPlan}
          </div>
          <p className="text-xs text-slate-500">{evalResult.disclaimer}</p>
        </div>
      )}

      {/* Champion Pool Selector */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-400 mr-1">Assign to:</span>
            <div className="flex items-center gap-1 p-1 bg-[#0B0F17] border border-slate-800 rounded-md">
              <button
                onClick={() => setTargetSide('blue')}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors ${targetSide === 'blue' ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400 hover:text-slate-200'}`}
              >
                Blue Side
              </button>
              <button
                onClick={() => setTargetSide('red')}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors ${targetSide === 'red' ? 'bg-rose-500/20 text-rose-300' : 'text-slate-400 hover:text-slate-200'}`}
              >
                Red Side
              </button>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#0B0F17] border border-slate-800 rounded-md">
              <button
                onClick={() => setActionMode('pick')}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors ${actionMode === 'pick' ? 'bg-slate-800 text-slate-100' : 'text-slate-400 hover:text-slate-200'}`}
              >
                Pick
              </button>
              <button
                onClick={() => setActionMode('ban')}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors ${actionMode === 'ban' ? 'bg-slate-800 text-slate-100' : 'text-slate-400 hover:text-slate-200'}`}
              >
                Ban
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0B0F17] border border-slate-800 rounded-md">
            {ROLES.map((role) => (
              <button
                key={role}
                onClick={() => setRoleFilter(role)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  roleFilter === role ? 'bg-slate-800 text-slate-50' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {role}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
          {filteredChampions.map((champ) => {
            const locked = fearlessLockedIds.has(champ.id);
            const used = currentUsedIds.has(champ.id);
            const disabled = locked || used;
            return (
              <button
                key={champ.id}
                disabled={disabled}
                onClick={() => assignChampion(champ.id)}
                className={`text-left px-3 py-2.5 rounded-md border transition-colors ${
                  locked
                    ? 'bg-amber-500/5 border-amber-500/20 text-amber-400/60 cursor-not-allowed'
                    : used
                      ? 'bg-[#0B0F17] border-slate-800/70 text-slate-600 cursor-not-allowed'
                      : 'bg-[#0E1420] border-slate-800 hover:border-sky-400/60 hover:bg-slate-800/60 text-slate-100'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-sm font-medium truncate">{champ.name}</span>
                  {locked && <Lock className="w-3 h-3 shrink-0" />}
                </div>
                <div className="mt-0.5 text-xs text-slate-400 truncate">
                  {locked ? 'Fearless locked' : used ? 'In draft' : `${champ.role} · ${champ.damageType}`}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
