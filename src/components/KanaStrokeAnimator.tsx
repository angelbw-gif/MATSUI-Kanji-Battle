import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Gauge, Pause, Play, RotateCcw } from 'lucide-react';
import { getKanaStrokes } from '../shared/kanaData.ts';

interface KanaStrokeAnimatorProps {
  character: string;
  reading?: string;
  strokes?: string[];
  size?: number;
  autoPlay?: boolean;
  compact?: boolean;
}

interface Point {
  x: number;
  y: number;
}

function parseStrokeStart(pathD: string): Point {
  const match = pathD.match(/M\s*(-?\d+(?:\.\d+)?)[\s,]+(-?\d+(?:\.\d+)?)/i);
  if (!match) return { x: 50, y: 50 };
  const x = Math.max(8, Math.min(92, Number(match[1])));
  const y = Math.max(8, Math.min(92, Number(match[2])));
  return { x, y };
}

function isHandakutenLoopPath(pathD: string): boolean {
  const qCount = (pathD.match(/Q/gi) ?? []).length;
  if (qCount !== 4) return false;
  const nums = pathD.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  if (nums.length < 4) return false;
  const startX = nums[0];
  const startY = nums[1];
  const endX = nums[nums.length - 2];
  const endY = nums[nums.length - 1];
  return Math.hypot(startX - endX, startY - endY) < 2;
}

function computeNonOverlappingBadges(points: Point[], minDist: number): Point[] {
  const placed: Point[] = [];
  const candidateOffsets: Array<[number, number]> = [
    [0, 0],
    [-minDist * 0.9, -minDist * 0.5],
    [minDist * 0.9, -minDist * 0.5],
    [0, -minDist * 1.05],
    [minDist * 0.95, minDist * 0.65],
    [-minDist * 0.95, minDist * 0.65],
    [0, minDist * 1.05],
  ];

  for (const pt of points) {
    let chosen = pt;
    for (const [dx, dy] of candidateOffsets) {
      const cx = Math.max(7, Math.min(93, pt.x + dx));
      const cy = Math.max(7, Math.min(93, pt.y + dy));
      const overlaps = placed.some((p) => Math.hypot(p.x - cx, p.y - cy) < minDist);
      if (!overlaps) {
        chosen = { x: cx, y: cy };
        break;
      }
    }
    placed.push(chosen);
  }
  return placed;
}

export function KanaStrokeAnimator({
  character,
  reading,
  strokes: strokesProp,
  size = 176,
  autoPlay = true,
  compact = false,
}: KanaStrokeAnimatorProps) {
  const strokes = useMemo(
    () => strokesProp ?? getKanaStrokes(character) ?? [],
    [strokesProp, character]
  );

  const isCompound = character.length > 1;
  const badgeRadius = isCompound ? 4.0 : 4.8;

  const strokeStarts = useMemo(
    () => strokes.map((d) => parseStrokeStart(d)),
    [strokes]
  );

  const badgePositions = useMemo(
    () => computeNonOverlappingBadges(strokeStarts, badgeRadius * 2 + 1.2),
    [strokeStarts, badgeRadius]
  );

  const [activeStrokeIdx, setActiveStrokeIdx] = useState(0);
  const [strokeProgress, setStrokeProgress] = useState(autoPlay ? 0 : 1);
  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [singleStrokeTarget, setSingleStrokeTarget] = useState<number | null>(null);
  const [speed, setSpeed] = useState<'normal' | 'slow'>('normal');
  const [showNumbers, setShowNumbers] = useState(true);
  const [brushPoint, setBrushPoint] = useState<Point | null>(null);
  const [playNonce, setPlayNonce] = useState(0);
  const arrowMarkerId = useId();

  const pathRefs = useRef<Array<SVGPathElement | null>>([]);

  // Reset animation cleanly whenever character changes
  useEffect(() => {
    setSingleStrokeTarget(null);
    if (autoPlay && strokes.length > 0) {
      setActiveStrokeIdx(0);
      setStrokeProgress(0);
      setIsPlaying(true);
      setPlayNonce((n) => n + 1);
    } else {
      setActiveStrokeIdx(strokes.length);
      setStrokeProgress(1);
      setIsPlaying(false);
    }
    setBrushPoint(null);
  }, [character, autoPlay, strokes.length]);

  // Animate active stroke via requestAnimationFrame
  useEffect(() => {
    if (!isPlaying || strokes.length === 0) return;
    if (activeStrokeIdx >= strokes.length) {
      setIsPlaying(false);
      setBrushPoint(null);
      return;
    }

    const durationMs = speed === 'slow' ? 1150 : 620;
    const pauseBetweenMs = speed === 'slow' ? 220 : 140;
    let rafId = 0;
    let pauseTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;
    const startTs = performance.now();

    const updateBrushAt = (progress: number) => {
      const pathEl = pathRefs.current[activeStrokeIdx];
      if (!pathEl) {
        setBrushPoint(strokeStarts[activeStrokeIdx] ?? null);
        return;
      }
      try {
        const totalLen = pathEl.getTotalLength();
        if (Number.isFinite(totalLen) && totalLen > 0) {
          const pt = pathEl.getPointAtLength(Math.max(0, Math.min(1, progress)) * totalLen);
          setBrushPoint({ x: pt.x, y: pt.y });
          return;
        }
      } catch {
        // Fallback for environments without SVG geometry methods
      }
      setBrushPoint(strokeStarts[activeStrokeIdx] ?? null);
    };

    const tick = (now: number) => {
      if (cancelled) return;
      const elapsed = now - startTs;
      const p = Math.min(1, elapsed / durationMs);
      setStrokeProgress(p);
      updateBrushAt(p);

      if (p < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setBrushPoint(null);
        pauseTimer = setTimeout(() => {
          if (cancelled) return;
          if (singleStrokeTarget !== null) {
            setIsPlaying(false);
            setSingleStrokeTarget(null);
            return;
          }
          if (activeStrokeIdx + 1 < strokes.length) {
            setStrokeProgress(0);
            setActiveStrokeIdx((idx) => idx + 1);
          } else {
            setActiveStrokeIdx(strokes.length);
            setIsPlaying(false);
          }
        }, pauseBetweenMs);
      }
    };

    setStrokeProgress(0);
    updateBrushAt(0);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (pauseTimer) clearTimeout(pauseTimer);
    };
  }, [isPlaying, activeStrokeIdx, speed, strokes.length, strokeStarts, singleStrokeTarget, playNonce]);

  function handleReplay() {
    if (strokes.length === 0) return;
    setSingleStrokeTarget(null);
    setActiveStrokeIdx(0);
    setStrokeProgress(0);
    setIsPlaying(true);
    setPlayNonce((n) => n + 1);
  }

  function handleTogglePlay() {
    if (strokes.length === 0) return;
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (activeStrokeIdx >= strokes.length) {
      handleReplay();
      return;
    }
    setSingleStrokeTarget(null);
    setIsPlaying(true);
    setPlayNonce((n) => n + 1);
  }

  function handleSelectStroke(targetIdx: number) {
    if (strokes.length === 0) return;
    const bounded = Math.max(0, Math.min(strokes.length - 1, targetIdx));
    setSingleStrokeTarget(bounded);
    setActiveStrokeIdx(bounded);
    setStrokeProgress(0);
    setIsPlaying(true);
    setPlayNonce((n) => n + 1);
  }

  if (strokes.length === 0) {
    return (
      <div className="pixel-card-soft p-4 text-center text-xs text-[#7c5840]">
        Data urutan goresan belum tersedia untuk karakter <strong className="font-jp">{character}</strong>.
      </div>
    );
  }

  const displayedStep =
    activeStrokeIdx >= strokes.length ? strokes.length : activeStrokeIdx + 1;

  return (
    <div
      data-testid="kana-stroke-animator"
      className={`pixel-card-soft ${compact ? 'p-3 space-y-2.5' : 'p-4 space-y-3'}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-bold text-[#2a180d]">
          Animasi Kakijun (書き順) ·{' '}
          <span className="font-jp text-sm text-[#c2410c]">{character}</span>
          {reading ? (
            <span className="font-mono-tabular text-[#7c5840]"> ({reading})</span>
          ) : null}
        </div>
        <div className="font-mono-tabular text-[11px] font-bold text-[#9a3412] bg-white border border-[#fed7aa] px-2 py-0.5 rounded-[4px]">
          Goresan {displayedStep}/{strokes.length}
        </div>
      </div>

      <div className={`flex ${compact ? 'flex-row items-center gap-3' : 'flex-col sm:flex-row items-center gap-4'}`}>
        {/* Practice Square Box (かな練習帳) */}
        <div
          className="relative shrink-0 bg-[#fffaf5] border-2 border-[#3b2314] rounded-[6px] shadow-[3px_3px_0_#fed7aa] select-none"
          style={{ width: size, height: size }}
        >
          <svg
            viewBox="0 0 100 100"
            className="w-full h-full block"
            role="img"
            aria-label={`Animasi urutan goresan huruf ${character} (${strokes.length} goresan)`}
          >
            {/* Practice grid frame & crosshairs */}
            <rect
              x="4"
              y="4"
              width="92"
              height="92"
              fill="none"
              stroke="#fed7aa"
              strokeWidth="0.9"
              strokeDasharray="3 3"
            />
            <line
              x1="50"
              y1="4"
              x2="50"
              y2="96"
              stroke="#fed7aa"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <line
              x1="4"
              y1="50"
              x2="96"
              y2="50"
              stroke="#fed7aa"
              strokeWidth="1"
              strokeDasharray="3 3"
            />

            <defs>
              <marker
                id={arrowMarkerId}
                viewBox="0 0 10 10"
                refX="5"
                refY="5"
                markerUnits="userSpaceOnUse"
                markerWidth={isCompound ? '6.5' : '8'}
                markerHeight={isCompound ? '6.5' : '8'}
                orient="auto"
              >
                <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="#ea580c" />
              </marker>
            </defs>

            {/* All strokes (guide skeleton + completed + active animated stroke) */}
            {strokes.map((d, idx) => {
              const isCompleted = idx < activeStrokeIdx;
              const isActive = idx === activeStrokeIdx;
              const isMaru = isHandakutenLoopPath(d);
              const baseStrokeW = isMaru
                ? isCompound
                  ? 2.2
                  : 3.4
                : isCompound
                  ? 4.4
                  : 6.4;
              const activeStrokeW = isMaru
                ? isCompound
                  ? 2.6
                  : 3.8
                : isCompound
                  ? 4.8
                  : 6.8;
              const guideStrokeW = isMaru
                ? isCompound
                  ? 1.6
                  : 2.2
                : isCompound
                  ? 2.8
                  : 4.0;
              return (
                <g key={`${character}-stroke-${idx}`}>
                  {/* Subtle guide skeleton aligned 1:1 with stroke geometry */}
                  <path
                    ref={(el) => {
                      pathRefs.current[idx] = el;
                    }}
                    d={d}
                    fill="none"
                    stroke={isCompleted ? 'transparent' : isActive ? '#fb923c' : '#dfc4aa'}
                    strokeOpacity={isActive && strokeProgress > 0.1 ? 0.5 : 1}
                    strokeWidth={guideStrokeW}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    markerEnd={isActive && !isMaru ? `url(#${arrowMarkerId})` : undefined}
                  />

                  {isCompleted && (
                    <path
                      d={d}
                      fill="none"
                      stroke="#2a180d"
                      strokeWidth={baseStrokeW}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}

                  {isActive && (
                    <path
                      d={d}
                      fill="none"
                      stroke="#ea580c"
                      strokeWidth={activeStrokeW}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      pathLength={100}
                      strokeDasharray="100 102"
                      strokeDashoffset={100 - strokeProgress * 100}
                    />
                  )}
                </g>
              );
            })}

            {/* Moving glowing brush point */}
            {isPlaying && activeStrokeIdx < strokes.length && brushPoint && (
              <g>
                <circle
                  cx={brushPoint.x}
                  cy={brushPoint.y}
                  r={isCompound ? 5.2 : 6.5}
                  fill="rgba(234, 88, 12, 0.28)"
                />
                <circle
                  cx={brushPoint.x}
                  cy={brushPoint.y}
                  r={isCompound ? 2.6 : 3.2}
                  fill="#c2410c"
                  stroke="#ffffff"
                  strokeWidth="1.1"
                />
              </g>
            )}

            {/* Non-overlapping stroke start numbers */}
            {showNumbers &&
              badgePositions.map((pt, idx) => {
                const isActive = idx === activeStrokeIdx;
                const isDone = idx < activeStrokeIdx;
                return (
                  <g
                    key={`${character}-num-${idx}`}
                    onClick={() => handleSelectStroke(idx)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={badgeRadius}
                      fill={isActive ? '#ea580c' : isDone ? '#3b2314' : '#ffffff'}
                      stroke={isActive ? '#2a180d' : isDone ? '#2a180d' : '#c2410c'}
                      strokeWidth="1.0"
                    />
                    <text
                      x={pt.x}
                      y={pt.y + (isCompound ? 1.6 : 1.9)}
                      textAnchor="middle"
                      fontSize={isCompound ? 4.8 : 5.6}
                      fontWeight="800"
                      fill={isActive || isDone ? '#ffffff' : '#c2410c'}
                    >
                      {idx + 1}
                    </text>
                  </g>
                );
              })}
          </svg>
        </div>

        {/* Playback Controls + Step Buttons */}
        <div className="flex-1 w-full space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="kakijun-play-btn"
              onClick={handleTogglePlay}
              className="pixel-btn bg-[#ea580c] text-white text-xs font-bold py-1.5 px-3 flex items-center gap-1 cursor-pointer"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? 'Jeda' : activeStrokeIdx >= strokes.length ? 'Putar' : 'Lanjut'}</span>
            </button>

            <button
              type="button"
              data-testid="kakijun-replay-btn"
              onClick={handleReplay}
              className="pixel-btn bg-white text-[#3b2314] text-xs font-bold py-1.5 px-3 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Ulangi</span>
            </button>

            <button
              type="button"
              data-testid="kakijun-speed-btn"
              onClick={() => setSpeed((s) => (s === 'normal' ? 'slow' : 'normal'))}
              className="pixel-btn bg-[#fff7ed] text-[#9a3412] text-xs font-bold py-1.5 px-2.5 flex items-center gap-1 cursor-pointer"
            >
              <Gauge className="w-3.5 h-3.5" />
              <span>{speed === 'slow' ? '0.5x Lambat' : '1x Normal'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowNumbers((v) => !v)}
              className={`px-2 py-1.5 text-[11px] font-bold rounded-[6px] border-2 cursor-pointer ${
                showNumbers
                  ? 'bg-[#ffedd5] border-[#ea580c] text-[#9a3412]'
                  : 'bg-white border-[#fed7aa] text-[#7c5840]'
              }`}
            >
              {showNumbers ? 'Nomor: On' : 'Nomor: Off'}
            </button>
          </div>

          {/* Step-by-step selector */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-label="Goresan sebelumnya"
              onClick={() =>
                handleSelectStroke(
                  activeStrokeIdx >= strokes.length ? strokes.length - 1 : Math.max(0, activeStrokeIdx - 1)
                )
              }
              className="p-1.5 rounded-[6px] border-2 border-[#fed7aa] bg-white text-[#3b2314] hover:border-[#3b2314] cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            {strokes.map((_, idx) => {
              const isCurrent = idx === activeStrokeIdx;
              const isDone = idx < activeStrokeIdx;
              return (
                <button
                  key={`${character}-step-${idx}`}
                  type="button"
                  onClick={() => handleSelectStroke(idx)}
                  className={`w-7 h-7 rounded-[6px] border-2 font-mono-tabular text-xs font-bold cursor-pointer transition-colors ${
                    isCurrent
                      ? 'bg-[#ea580c] border-[#3b2314] text-white'
                      : isDone
                        ? 'bg-[#ffedd5] border-[#ea580c] text-[#9a3412]'
                        : 'bg-white border-[#fed7aa] text-[#3b2314] hover:border-[#3b2314]'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}

            <button
              type="button"
              aria-label="Goresan berikutnya"
              onClick={() =>
                handleSelectStroke(
                  activeStrokeIdx >= strokes.length - 1 ? 0 : activeStrokeIdx + 1
                )
              }
              className="p-1.5 rounded-[6px] border-2 border-[#fed7aa] bg-white text-[#3b2314] hover:border-[#3b2314] cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="text-[11px] text-[#7c5840] leading-snug">
            Klik angka goresan atau nomor pada kotak untuk melihat ulang arah gerak kuas satu per
            satu.
          </p>
        </div>
      </div>
    </div>
  );
}
