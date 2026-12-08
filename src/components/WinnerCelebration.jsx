import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { STRINGS, formatCount, PLURALS } from '../strings.sl.js';
import { StationLogo, FlameIcon } from './Header.jsx';

const FINALE_PALETTE = [
  '#ef4444', // firefighter crimson
  '#f97316', // ember orange
  '#fbbf24', // champion gold
  '#d9f520', // hi-vis fire hose neon yellow-green
  '#38bdf8', // pressurized water spray cyan
  '#ffffff',
];

const BRONZE_BURST = ['#fb923c', '#d97706', '#d9f520', '#fef08a'];
const SILVER_BURST = ['#e2e8f0', '#94a3b8', '#38bdf8', '#d9f520'];
const GOLD_BURST = ['#fbbf24', '#fef08a', '#f97316', '#ef4444', '#d9f520', '#38bdf8'];

function getStationPositions(count) {
  if (count === 1) return [0.5];
  if (count === 2) return [0.28, 0.72];
  return [0.167, 0.5, 0.833];
}

/**
 * Illustrated coiled hi-vis neon fire hose emblem for the pre-reveal gate.
 * Inspired by woven yellow-green Slovenian PGD hoses with Storz couplings.
 */
function CoiledHoseIllustration() {
  return (
    <svg
      className="gate-hose-svg"
      viewBox="0 0 180 96"
      width="180"
      height="96"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="gate-hose-body" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ecfd60" />
          <stop offset="45%" stopColor="#c9ea17" />
          <stop offset="100%" stopColor="#85a60b" />
        </linearGradient>
        <linearGradient id="gate-storz" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f5ede4" />
          <stop offset="45%" stopColor="#b9aa9a" />
          <stop offset="100%" stopColor="#6f6459" />
        </linearGradient>
        <pattern id="gate-weave" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(45,62,5,0.22)" strokeWidth="1.6" />
        </pattern>
      </defs>

      {/* Soft ground shadow */}
      <ellipse cx="98" cy="84" rx="64" ry="8" fill="rgba(0,0,0,0.45)" />

      {/* Outer coiled hose drum */}
      <ellipse cx="104" cy="54" rx="56" ry="26" fill="#7c9c08" stroke="#536b04" strokeWidth="1.5" />
      <ellipse cx="104" cy="46" rx="56" ry="24" fill="url(#gate-hose-body)" stroke="#6c8907" strokeWidth="1.5" />
      <ellipse cx="104" cy="46" rx="56" ry="24" fill="url(#gate-weave)" />

      {/* Concentric coiled layers */}
      <ellipse cx="104" cy="46" rx="46" ry="19" fill="none" stroke="rgba(68,90,4,0.48)" strokeWidth="2" />
      <ellipse cx="104" cy="46" rx="36" ry="14.5" fill="none" stroke="rgba(68,90,4,0.48)" strokeWidth="2" />
      <ellipse cx="104" cy="46" rx="26" ry="10.5" fill="none" stroke="rgba(68,90,4,0.48)" strokeWidth="2" />
      <ellipse cx="104" cy="46" rx="16" ry="6.5" fill="#465905" stroke="rgba(236,253,96,0.4)" strokeWidth="1.2" />

      {/* Center Storz coupling peeking out */}
      <rect x="97" y="34" width="14" height="11" rx="2.5" fill="url(#gate-storz)" stroke="#4f463e" strokeWidth="1" />
      <rect x="94" y="37" width="4" height="4" rx="1" fill="#dcd1c5" />

      {/* Unrolling front lead segment */}
      <path
        d="M 42 52 Q 86 58 134 62 L 134 76 Q 84 74 42 70 Z"
        fill="url(#gate-hose-body)"
        stroke="#6a8707"
        strokeWidth="1.4"
      />
      <path
        d="M 42 52 Q 86 58 134 62 L 134 76 Q 84 74 42 70 Z"
        fill="url(#gate-weave)"
      />

      {/* Front Storz coupling with locking lugs */}
      <g transform="translate(22, 47)">
        <rect x="10" y="3" width="12" height="22" rx="3" fill="url(#gate-storz)" stroke="#4c433b" strokeWidth="1.2" />
        <rect x="2" y="1" width="10" height="26" rx="4" fill="url(#gate-storz)" stroke="#4c433b" strokeWidth="1.2" />
        <rect x="0" y="6" width="5" height="4" rx="1.2" fill="#efe6dc" />
        <rect x="0" y="18" width="5" height="4" rx="1.2" fill="#efe6dc" />
        <line x1="7" y1="3" x2="7" y2="25" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
      </g>
    </svg>
  );
}

/**
 * Animated SVG firefighter hose track that physically unrolls from left to right,
 * spinning & shrinking the hi-vis yellow-green hose coil as each podium station unlocks,
 * pulsing with water pressure during suspense, and ending in a gleaming Storz nozzle.
 */
function FireHoseTrack({
  progress,
  stations,
  revealedCount,
  isSuspense,
  isFinale,
  pressurePct,
  reducedMotion,
}) {
  const viewWidth = 1000;
  const startX = 64;
  const maxEndX = 910;
  const trackY = 58;
  const headX = Math.max(startX + 12, Math.min(maxEndX, viewWidth * progress));
  const normProgress = Math.max(0, Math.min(1, (headX - startX) / (maxEndX - startX)));

  // Coil shrinks realistically as more hose unwinds and rotates proportionally to distance
  const coilRadius = Math.max(15, 34 - normProgress * 19);
  const coilRotation = normProgress * 1080;
  const showNozzle = isFinale || normProgress >= 0.96;

  return (
    <div
      className={`hose-track-wrap ${isSuspense ? 'hose-is-pressurized' : ''} ${
        isFinale ? 'hose-is-finale' : ''
      }`}
      aria-hidden="true"
    >
      <svg
        className="hose-track-svg"
        viewBox="0 0 1000 104"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <linearGradient id="hose-neon-grad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f3ff7a" />
            <stop offset="32%" stopColor="#d4f31c" />
            <stop offset="72%" stopColor="#a9cb0e" />
            <stop offset="100%" stopColor="#6f8c06" />
          </linearGradient>

          <linearGradient id="hose-surge-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(56, 189, 248, 0)" />
            <stop offset="50%" stopColor="rgba(255, 255, 255, 0.85)" />
            <stop offset="100%" stopColor="rgba(251, 191, 36, 0)" />
          </linearGradient>

          <linearGradient id="storz-metal" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f8f2ea" />
            <stop offset="40%" stopColor="#c4b6a6" />
            <stop offset="78%" stopColor="#7a6f64" />
            <stop offset="100%" stopColor="#b0a294" />
          </linearGradient>

          <linearGradient id="nozzle-red" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f87171" />
            <stop offset="50%" stopColor="#dc2626" />
            <stop offset="100%" stopColor="#7f1d1d" />
          </linearGradient>

          <pattern
            id="hose-weave-pattern"
            width="10"
            height="10"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(42)"
          >
            <line x1="0" y1="0" x2="0" y2="10" stroke="rgba(52,70,5,0.28)" strokeWidth="2.4" />
          </pattern>

          <filter id="hose-glow" x="-15%" y="-60%" width="130%" height="220%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Subtle dark guide rail beneath */}
        <line
          x1={startX}
          y1={trackY}
          x2={maxEndX}
          y2={trackY}
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray="10 12"
        />

        {/* Hydrant / left Storz inlet dock */}
        <g transform={`translate(${startX - 36}, ${trackY - 20})`}>
          <rect x="0" y="5" width="22" height="30" rx="5" fill="url(#nozzle-red)" stroke="#fca5a5" strokeWidth="1.2" />
          <rect x="20" y="3" width="16" height="34" rx="3" fill="url(#storz-metal)" stroke="#4c433b" strokeWidth="1.4" />
          <rect x="24" y="0" width="8" height="4" rx="1.2" fill="#f3ebe2" />
          <rect x="24" y="36" width="8" height="4" rx="1.2" fill="#f3ebe2" />
        </g>

        {/* Unrolled flat/pressurized neon yellow-green woven fire hose */}
        {headX > startX + 2 && (
          <g filter={isSuspense || isFinale ? 'url(#hose-glow)' : undefined}>
            <rect
              x={startX}
              y={trackY - 11}
              width={Math.max(0, headX - startX)}
              height="22"
              rx="6"
              fill="url(#hose-neon-grad)"
              stroke="#5c7605"
              strokeWidth="1.5"
            />
            <rect
              x={startX}
              y={trackY - 11}
              width={Math.max(0, headX - startX)}
              height="22"
              rx="6"
              fill="url(#hose-weave-pattern)"
            />
            {/* Top specular sheen */}
            <rect
              x={startX + 4}
              y={trackY - 8}
              width={Math.max(0, headX - startX - 8)}
              height="4"
              rx="2"
              fill="rgba(255,255,255,0.34)"
            />
            {/* Pressurized surge pulse during suspense */}
            {isSuspense && !reducedMotion && (
              <rect
                className="hose-pressure-wave"
                x={startX}
                y={trackY - 10}
                width={Math.max(0, headX - startX)}
                height="20"
                rx="6"
                fill="url(#hose-surge-grad)"
                opacity={0.35 + (pressurePct / 100) * 0.55}
              />
            )}
          </g>
        )}

        {/* Storz coupling milestone nodes aligned beneath each podium station */}
        {stations.map((stationXRatio, idx) => {
          const sx = viewWidth * stationXRatio;
          const isReached = headX >= sx - 8;
          const isUnlocked = idx < revealedCount;
          const isChampionStation = idx === stations.length - 1;
          const ringColor = isChampionStation
            ? '#fbbf24'
            : idx === stations.length - 2
              ? '#e2e8f0'
              : '#f97316';

          return (
            <g key={stationXRatio} transform={`translate(${sx}, ${trackY})`}>
              {/* Vertical connector rising up to the podium pillar */}
              <line
                x1="0"
                y1="-14"
                x2="0"
                y2="-46"
                stroke={isUnlocked ? ringColor : 'rgba(255,255,255,0.16)'}
                strokeWidth={isUnlocked ? '4' : '2'}
                strokeDasharray={isUnlocked ? undefined : '4 5'}
              />
              {/* Storz coupling collar */}
              <rect
                x="-11"
                y="-15"
                width="22"
                height="30"
                rx="4"
                fill={isReached ? 'url(#storz-metal)' : '#2b303c'}
                stroke={isUnlocked ? ringColor : '#4f586b'}
                strokeWidth={isUnlocked ? '2.4' : '1.4'}
              />
              <rect
                x="-5"
                y="-19"
                width="10"
                height="4"
                rx="1.2"
                fill={isReached ? '#f3ebe2' : '#464e62'}
              />
              <rect
                x="-5"
                y="15"
                width="10"
                height="4"
                rx="1.2"
                fill={isReached ? '#f3ebe2' : '#464e62'}
              />
              {/* Glowing pressure indicator LED */}
              <circle
                cx="0"
                cy="0"
                r={isUnlocked ? '5' : '3.5'}
                fill={isUnlocked ? ringColor : isReached ? '#d9f520' : '#475064'}
              />
            </g>
          );
        })}

        {/* Rolling hose coil OR finished fire nozzle at the leading end */}
        {!showNozzle ? (
          <g
            transform={`translate(${headX}, ${trackY + 11 - coilRadius}) rotate(${coilRotation})`}
            className="hose-coil-group"
          >
            {/* Outer hi-vis wheel */}
            <circle
              cx="0"
              cy="0"
              r={coilRadius}
              fill="url(#hose-neon-grad)"
              stroke="#5c7605"
              strokeWidth="2"
            />
            <circle cx="0" cy="0" r={coilRadius} fill="url(#hose-weave-pattern)" />
            {/* Concentric coiled rings */}
            <circle
              cx="0"
              cy="0"
              r={coilRadius * 0.78}
              fill="none"
              stroke="rgba(62,82,4,0.55)"
              strokeWidth="2"
            />
            <circle
              cx="0"
              cy="0"
              r={coilRadius * 0.56}
              fill="none"
              stroke="rgba(62,82,4,0.55)"
              strokeWidth="2"
            />
            <circle
              cx="0"
              cy="0"
              r={coilRadius * 0.34}
              fill="#3d4d05"
              stroke="#ecfd60"
              strokeWidth="1.4"
            />
            {/* Spinning Storz center lug so rotation is unmistakably visible */}
            <rect x="-4" y={-coilRadius * 0.28} width="8" height={coilRadius * 0.56} rx="2" fill="url(#storz-metal)" />
            <rect x={-coilRadius * 0.28} y="-4" width={coilRadius * 0.56} height="8" rx="2" fill="url(#storz-metal)" />
          </g>
        ) : (
          <g transform={`translate(${headX - 4}, ${trackY})`}>
            {/* Storz coupling -> Red fire nozzle spraying upward/outward */}
            <rect x="-4" y="-14" width="14" height="28" rx="3" fill="url(#storz-metal)" stroke="#4c433b" strokeWidth="1.4" />
            <path
              d="M 10 -12 L 38 -8 L 44 -12 L 44 12 L 38 8 L 10 12 Z"
              fill="url(#nozzle-red)"
              stroke="#fca5a5"
              strokeWidth="1.4"
            />
            <rect x="18" y="-18" width="6" height="10" rx="2" fill="#e2e8f0" />
            {/* Celebratory water/gold jet flare */}
            <path
              d="M 45 -5 L 70 -20 L 66 0 L 70 20 L 45 5 Z"
              fill="rgba(56, 189, 248, 0.55)"
              className="nozzle-spray-flare"
            />
          </g>
        )}
      </svg>
    </div>
  );
}

/**
 * Full-screen winner announcement system:
 *   - mode="gate": Pre-announcement curtain hiding leaderboard & points until host triggers reveal.
 *   - mode="ceremony": Kahoot-style firefighter hose-unrolling Top 3 podium reveal with suspense pause.
 */
export function WinnerCelebration({
  mode, // 'gate' | 'ceremony' | null
  podiumEntries = [],
  wonViaTieBreaker = false,
  readOnly = false,
  reducedMotion = false,
  onStartReveal,
  onDismissGate,
  onClose,
}) {
  const canvasRef = useRef(null);
  const burstQueueRef = useRef([]);
  const ceremonyTimersRef = useRef([]);
  const ceremonyActiveRef = useRef(false);
  const finaleActiveRef = useRef(false);
  const suspenseActiveRef = useRef(false);

  const [replaySeed, setReplaySeed] = useState(0);
  const [phase, setPhase] = useState('intro'); // 'intro' | 'rolling' | 'revealed' | 'suspense' | 'finale'
  const [revealedCount, setRevealedCount] = useState(0);
  const [hoseTarget, setHoseTarget] = useState(0.08);
  const [hoseProgress, setHoseProgress] = useState(0.08);
  const [pressurePct, setPressurePct] = useState(0);
  const [statusText, setStatusText] = useState(STRINGS.celebration.stageIntro);

  const count = podiumEntries.length;
  const stations = useMemo(() => getStationPositions(count), [count]);
  const championEntry = count > 0 ? podiumEntries[count - 1] : null;

  const triggerBurst = useCallback((xRatio, yRatio, colors, amount = 42) => {
    burstQueueRef.current.push({ xRatio, yRatio, colors, amount });
  }, []);

  const clearCeremonyTimers = useCallback(() => {
    for (const id of ceremonyTimersRef.current) {
      window.clearTimeout(id);
    }
    ceremonyTimersRef.current = [];
  }, []);

  const skipToFinale = useCallback(() => {
    if (count === 0) return;
    clearCeremonyTimers();
    setPhase('finale');
    setRevealedCount(count);
    setHoseTarget(0.89);
    setHoseProgress(0.89);
    setPressurePct(100);
    setStatusText(STRINGS.celebration.eyebrow);
    if (!reducedMotion) {
      triggerBurst(0.5, 0.45, GOLD_BURST, 95);
    }
  }, [count, clearCeremonyTimers, reducedMotion, triggerBurst]);

  // Keyboard Escape handling
  useEffect(() => {
    if (!mode) return undefined;
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (mode === 'ceremony') {
        onClose();
      } else if (mode === 'gate' && !readOnly && onDismissGate) {
        onDismissGate();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, readOnly, onClose, onDismissGate]);

  // Keep refs synced for canvas particle behavior
  useEffect(() => {
    ceremonyActiveRef.current = mode === 'ceremony';
    finaleActiveRef.current = mode === 'ceremony' && phase === 'finale';
    suspenseActiveRef.current = mode === 'ceremony' && phase === 'suspense';
  }, [mode, phase]);

  // Choreographed Kahoot + Fire Hose Timeline
  useEffect(() => {
    if (mode !== 'ceremony' || count === 0) return undefined;

    if (reducedMotion) {
      setPhase('finale');
      setRevealedCount(count);
      setHoseTarget(0.89);
      setHoseProgress(0.89);
      setPressurePct(100);
      setStatusText(STRINGS.celebration.eyebrow);
      return undefined;
    }

    clearCeremonyTimers();
    const schedule = (delayMs, fn) => {
      const id = window.setTimeout(fn, delayMs);
      ceremonyTimersRef.current.push(id);
    };

    // Reset ceremony state cleanly
    setPhase('intro');
    setRevealedCount(0);
    setHoseTarget(0.08);
    setHoseProgress(0.08);
    setPressurePct(0);
    setStatusText(STRINGS.celebration.stageIntro);

    let cursor = 800;

    // Reveal each non-winner podium step (3rd, then 2nd)
    for (let idx = 0; idx < count - 1; idx += 1) {
      const entry = podiumEntries[idx];
      const stationPos = stations[idx];
      const burstColors = entry.slot === 3 ? BRONZE_BURST : SILVER_BURST;
      const revealIndex = idx + 1;

      schedule(cursor, () => {
        setPhase('rolling');
        setHoseTarget(stationPos);
        setStatusText(STRINGS.celebration.stageUnrolling(entry.rank));
      });
      cursor += 920;

      schedule(cursor, () => {
        setPhase('revealed');
        setRevealedCount(revealIndex);
        setStatusText(STRINGS.celebration.placeLabel(entry.rank));
        triggerBurst(stationPos, 0.62, burstColors, 48);
      });
      cursor += 2050;
    }

    // Roll hose to 1st place station -> dramatic suspense pause -> Champion Finale!
    const finalStation = stations[count - 1];
    schedule(cursor, () => {
      setPhase('rolling');
      setHoseTarget(finalStation);
      setStatusText(STRINGS.celebration.stageUnrolling(1));
    });
    cursor += 950;

    // Suspense build-up before revealing 1st place
    const suspenseStart = cursor;
    const suspenseDuration = 2750;
    schedule(suspenseStart, () => {
      setPhase('suspense');
      setStatusText(STRINGS.celebration.stageSuspenseHint);
    });

    // Smooth pressure climb ticks during suspense
    const pressureSteps = 22;
    for (let step = 1; step <= pressureSteps; step += 1) {
      const pct = Math.round((step / pressureSteps) * 100);
      schedule(suspenseStart + Math.round((suspenseDuration * step) / pressureSteps), () => {
        setPressurePct(pct);
      });
    }

    cursor += suspenseDuration;

    // GRAND FINALE!
    schedule(cursor, () => {
      setPhase('finale');
      setRevealedCount(count);
      setHoseTarget(0.89);
      setPressurePct(100);
      setStatusText(STRINGS.celebration.eyebrow);
      triggerBurst(finalStation, 0.56, GOLD_BURST, 95);
      triggerBurst(0.5, 0.36, FINALE_PALETTE, 75);
    });

    return clearCeremonyTimers;
  }, [mode, count, podiumEntries, stations, reducedMotion, replaySeed, triggerBurst, clearCeremonyTimers]);

  // Smooth rAF easing for the rolling hose coil
  useEffect(() => {
    if (mode !== 'ceremony' || reducedMotion) return undefined;
    let rafId = 0;

    const tick = () => {
      setHoseProgress((prev) => {
        const diff = hoseTarget - prev;
        if (Math.abs(diff) < 0.002) return hoseTarget;
        return prev + diff * 0.1;
      });
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [mode, hoseTarget, reducedMotion]);

  // High-DPI Canvas engine for ambient embers, coupling bursts, and finale confetti/water-spray
  useEffect(() => {
    if (!mode || reducedMotion) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    // Rising firefighter embers (always present in gate & ceremony)
    const emberCount = Math.min(48, Math.max(24, Math.floor(width / 26)));
    const embers = Array.from({ length: emberCount }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.7,
      vy: -(0.6 + Math.random() * 1.4),
      size: 1.8 + Math.random() * 3.2,
      color: i % 4 === 0 ? '#d9f520' : i % 2 === 0 ? '#f97316' : '#fbbf24',
      alpha: 0.35 + Math.random() * 0.55,
    }));

    // Falling celebration confetti (active during finale)
    const confettiCount = Math.min(95, Math.max(45, Math.floor(width / 14)));
    const confetti = Array.from({ length: confettiCount }, (_, i) => ({
      x: Math.random() * width,
      y: -Math.random() * height,
      vx: (Math.random() - 0.5) * 2.2,
      vy: 2.0 + Math.random() * 2.8,
      size: 6 + Math.random() * 7,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.16,
      color: FINALE_PALETTE[i % FINALE_PALETTE.length],
    }));

    // Explosive one-shot burst particles (sparks & water droplets)
    const bursts = [];

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // Drain queued bursts
      while (burstQueueRef.current.length > 0) {
        const req = burstQueueRef.current.shift();
        const originX = width * req.xRatio;
        const originY = height * req.yRatio;
        for (let i = 0; i < req.amount; i += 1) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 2.4 + Math.random() * 8.2;
          bursts.push({
            x: originX,
            y: originY,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 2.6,
            size: 2.5 + Math.random() * 5,
            rot: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.22,
            life: 1,
            decay: 0.012 + Math.random() * 0.016,
            isRect: i % 3 === 0,
            color: req.colors[i % req.colors.length],
          });
        }
      }

      const speedBoost = suspenseActiveRef.current ? 2.4 : 1;

      // 1. Rising embers
      for (const e of embers) {
        e.x += e.vx + Math.sin(e.y * 0.018) * 0.35;
        e.y += e.vy * speedBoost;
        if (e.y < -12) {
          e.y = height + 12;
          e.x = Math.random() * width;
        }
        if (e.x < -12) e.x = width + 12;
        if (e.x > width + 12) e.x = -12;

        ctx.save();
        ctx.globalAlpha = suspenseActiveRef.current ? Math.min(1, e.alpha + 0.25) : e.alpha;
        ctx.fillStyle = e.color;
        ctx.shadowColor = e.color;
        ctx.shadowBlur = 9;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 2. Finale confetti shower
      if (finaleActiveRef.current) {
        for (const c of confetti) {
          c.x += c.vx;
          c.y += c.vy;
          c.rot += c.vRot;
          if (c.y > height + 20) {
            c.y = -18;
            c.x = Math.random() * width;
          }
          if (c.x < -20) c.x = width + 20;
          if (c.x > width + 20) c.x = -20;

          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.rotate(c.rot);
          ctx.fillStyle = c.color;
          ctx.fillRect(-c.size / 2, -c.size * 0.3, c.size, c.size * 0.6);
          ctx.restore();
        }
      }

      // 3. Explosive spark/water-droplet bursts
      for (let i = bursts.length - 1; i >= 0; i -= 1) {
        const b = bursts[i];
        b.x += b.vx;
        b.y += b.vy;
        b.vy += 0.16; // gravity
        b.vx *= 0.985;
        b.rot += b.vRot;
        b.life -= b.decay;

        if (b.life <= 0) {
          bursts.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, b.life);
        ctx.translate(b.x, b.y);
        ctx.fillStyle = b.color;
        if (b.isRect) {
          ctx.rotate(b.rot);
          ctx.fillRect(-b.size / 2, -b.size * 0.35, b.size, b.size * 0.7);
        } else {
          ctx.shadowColor = b.color;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(0, 0, b.size * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [mode, reducedMotion]);

  if (!mode) return null;

  const isFinale = phase === 'finale';
  const isSuspense = phase === 'suspense';

  return (
    <div
      className={`celebration-overlay ${mode === 'gate' ? 'celebration-gate-mode' : 'celebration-ceremony-mode'} ${
        isSuspense ? 'celebration-suspense' : ''
      } ${isFinale ? 'celebration-finale' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="celebration-dialog-title"
    >
      {/* Subtle firefighter rotating ambient siren beams */}
      {!reducedMotion && (
        <div className="siren-beams" aria-hidden="true">
          <div className="siren-beam siren-beam-blue" />
          <div className="siren-beam siren-beam-red" />
        </div>
      )}

      {!reducedMotion && <canvas ref={canvasRef} className="celebration-canvas" />}

      {mode === 'gate' ? (
        <div className="announcement-gate-card">
          <div className="celebration-logo-wrap">
            <StationLogo className="celebration-logo" decorative />
          </div>

          <CoiledHoseIllustration />

          <div className="celebration-eyebrow">{STRINGS.celebration.readyEyebrow}</div>
          <h2 id="celebration-dialog-title" className="gate-title">
            {readOnly
              ? STRINGS.celebration.spectatorWaitingTitle
              : STRINGS.celebration.readyTitle}
          </h2>
          <p className="gate-body">
            {readOnly
              ? STRINGS.celebration.spectatorWaitingBody
              : STRINGS.celebration.readyBody}
          </p>

          {!readOnly ? (
            <div className="gate-actions">
              <button
                type="button"
                className="btn btn-accent gate-reveal-btn"
                onClick={onStartReveal}
                autoFocus
              >
                <FlameIcon className="gate-btn-flame" animated={!reducedMotion} />
                <span>{STRINGS.celebration.revealButton}</span>
              </button>
              {onDismissGate && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm gate-back-btn"
                  onClick={onDismissGate}
                >
                  {STRINGS.celebration.editResultsButton}
                </button>
              )}
            </div>
          ) : (
            <div className="gate-waiting-pill">
              <span className="gate-beacon-dot" aria-hidden="true" />
              <span>{STRINGS.celebration.ceremonyHeader}</span>
            </div>
          )}
        </div>
      ) : (
        <div className="ceremony-stage">
          {/* Top bar */}
          <div className="ceremony-topbar">
            <div className="ceremony-brand">
              <div className="ceremony-mini-emblem">
                <StationLogo className="ceremony-mini-logo" decorative />
              </div>
              <div>
                <div className="ceremony-eyebrow">{STRINGS.app.subtitle}</div>
                <h2 id="celebration-dialog-title" className="ceremony-title">
                  {STRINGS.celebration.ceremonyHeader}
                </h2>
              </div>
            </div>

            {!isFinale && (
              <button
                type="button"
                className="btn btn-ghost btn-sm ceremony-skip-btn"
                onClick={skipToFinale}
              >
                {STRINGS.celebration.skipButton} →
              </button>
            )}
          </div>

          {/* Dynamic Stage Banner / Suspense Pressure Gauge / Finale Winner Spotlight */}
          {!isFinale ? (
            <div
              className={`ceremony-status-banner ${isSuspense ? 'is-suspense' : ''}`}
              aria-live="polite"
            >
              <span className="ceremony-status-text">{statusText}</span>
              {isSuspense && (
                <div className="pressure-meter">
                  <div className="pressure-meter-labels">
                    <span>{STRINGS.celebration.pressureLabel}</span>
                    <strong>{(pressurePct / 10).toFixed(1).replace('.', ',')} bar</strong>
                  </div>
                  <div className="pressure-meter-track">
                    <div
                      className="pressure-meter-fill"
                      style={{ width: `${pressurePct}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            championEntry && (
              <div className="finale-hero" aria-live="polite">
                <div className="finale-hero-badge">
                  <FlameIcon animated={!reducedMotion} />
                  <span>{STRINGS.celebration.eyebrow}</span>
                  <FlameIcon animated={!reducedMotion} />
                </div>
                <h3 className="celebration-winner-name">{championEntry.name}</h3>
                <p className="finale-hero-points">
                  {formatCount(championEntry.points, PLURALS.point)}
                  {wonViaTieBreaker && (
                    <span className="finale-tb-note">
                      {' '}· {STRINGS.celebration.tieBreakerNote}
                    </span>
                  )}
                </p>
                {championEntry.members.length > 0 && (
                  <div className="celebration-members">
                    {championEntry.members.map((member, idx) => (
                      <span
                        key={member.id}
                        className="celebration-member-chip"
                        style={{ '--member-i': idx }}
                      >
                        {member.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )
          )}

          {/* Kahoot-style Ascending Podium Pillars */}
          <div className={`podium-arena podium-count-${count}`}>
            {podiumEntries.map((entry, idx) => {
              const isRevealed = idx < revealedCount;
              const isChampion = idx === count - 1;
              const showSuspenseMystery = isChampion && isSuspense && !isRevealed;
              const tierClass =
                entry.slot === 1
                  ? 'podium-tier-gold'
                  : entry.slot === 2
                    ? 'podium-tier-silver'
                    : 'podium-tier-bronze';

              return (
                <div
                  key={entry.groupId}
                  className={`podium-column ${tierClass} ${
                    isRevealed ? 'is-revealed' : ''
                  } ${showSuspenseMystery ? 'is-suspense-mystery' : ''}`}
                >
                  {/* Floating Team Card above pillar */}
                  <div className="podium-team-card">
                    {isRevealed ? (
                      <>
                        {isChampion && (
                          <div className="podium-crown" aria-hidden="true">
                            <FlameIcon animated={!reducedMotion} />
                          </div>
                        )}
                        <div className="podium-team-name">{entry.name}</div>
                        <div className="podium-team-points">
                          {formatCount(entry.points, PLURALS.point)}
                        </div>
                        {entry.members.length > 0 && (
                          <div className="podium-team-members">
                            {entry.members.map((m) => m.name).join(', ')}
                          </div>
                        )}
                      </>
                    ) : showSuspenseMystery ? (
                      <div className="podium-mystery-box">
                        <span className="podium-mystery-q">?</span>
                        <span className="podium-mystery-label">
                          {STRINGS.celebration.stageSuspenseTitle}
                        </span>
                      </div>
                    ) : null}
                  </div>

                  {/* Rising Podium Pillar */}
                  <div className="podium-pillar">
                    <span className="podium-rank-num">{entry.rank}.</span>
                    <span className="podium-rank-sub">
                      {STRINGS.celebration.placeLabel(entry.rank)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Unrolling Hi-Vis Firefighter Hose Track */}
          <FireHoseTrack
            progress={hoseProgress}
            stations={stations}
            revealedCount={revealedCount}
            isSuspense={isSuspense}
            isFinale={isFinale}
            pressurePct={pressurePct}
            reducedMotion={reducedMotion}
          />

          {/* Finale Controls */}
          {isFinale && (
            <div className="ceremony-finale-actions">
              <button
                type="button"
                className="btn btn-accent btn-lg"
                onClick={onClose}
                autoFocus
              >
                {STRINGS.celebration.showLeaderboardButton}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setReplaySeed((s) => s + 1)}
              >
                {STRINGS.celebration.replayButton}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
