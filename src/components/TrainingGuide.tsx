import { useState, useEffect, useCallback, useLayoutEffect, useRef } from 'react';
import {
  X,
  MapPin,
  Search,
  Package,
  Plus,
  Minus,
  Check,
  ArrowRight,
  ArrowLeft,
  ArrowDownToLine,
  ArrowUpFromLine,
  ClipboardCheck,
  WifiOff,
  BookOpen,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { TEXT as t } from '../lib/i18n';

interface TrainingGuideProps {
  onClose: () => void;
}

interface TourStep {
  id: string;
  targetSelector?: string;
  padding?: number;
  radius?: number;
  title: string;
  description: string;
  kind?: 'welcome' | 'spotlight' | 'practice';
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    kind: 'welcome',
    title: t.guide1Title,
    description: t.guide1Desc,
  },
  {
    id: 'location',
    kind: 'spotlight',
    targetSelector: '[data-tour="location-card"]',
    padding: 8,
    radius: 20,
    title: t.guide2Title,
    description: t.guide2Desc,
  },
  {
    id: 'search',
    kind: 'spotlight',
    targetSelector: '[data-tour="search-input"]',
    padding: 7,
    radius: 18,
    title: t.guide3Title,
    description: t.guide3Desc,
  },
  {
    id: 'refresh',
    kind: 'spotlight',
    targetSelector: '[data-tour="refresh-btn"]',
    padding: 7,
    radius: 16,
    title: t.guideRefreshTitle,
    description: t.guideRefreshDesc,
  },
  {
    id: 'practice',
    kind: 'practice',
    title: t.guide4Title,
    description: t.guide4Desc,
  },
  {
    id: 'tabs',
    kind: 'spotlight',
    targetSelector: '[data-tour="bottom-nav"]',
    padding: 4,
    radius: 14,
    title: t.guide6TabsTitle,
    description: `${t.navEntry}: ${t.guide6EntryTab}. ${t.navList}: ${t.guide6ListTab}. ${t.navStock}: ${t.guide6StockTab}.`,
  },
  {
    id: 'replay',
    kind: 'spotlight',
    targetSelector: '[data-tour="guide-btn"]',
    padding: 7,
    radius: 16,
    title: t.guideReplayTitle,
    description: t.guideReplayDesc,
  },
];

interface HighlightRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Builds a slightly organic, hand-drawn rounded loop path around a target rect */
function buildSketchLoopPath(r: HighlightRect): string {
  const { x, y, width: w, height: h } = r;
  const rx = Math.min(20, w * 0.18, h * 0.35);
  // Slight marker overshoot for authentic trainer-drawn feel
  const l = x - 1;
  const tY = y - 1;
  const rt = x + w + 1;
  const b = y + h + 1;
  const midX = x + w / 2;
  const midY = y + h / 2;

  return [
    `M ${l + rx} ${tY + 1}`,
    `Q ${midX} ${tY - 3.5} ${rt - rx} ${tY + 1.5}`,
    `Q ${rt + 3} ${tY} ${rt + 1} ${tY + rx}`,
    `Q ${rt + 3.5} ${midY} ${rt + 0.5} ${b - rx}`,
    `Q ${rt + 2.5} ${b + 3} ${rt - rx} ${b + 1}`,
    `Q ${midX} ${b + 3.5} ${l + rx} ${b + 0.5}`,
    `Q ${l - 3} ${b + 2} ${l - 1} ${b - rx}`,
    `Q ${l - 3.5} ${midY} ${l - 0.5} ${tY + rx}`,
    `Q ${l - 2} ${tY - 2} ${l + rx + 10} ${tY - 1.5}`,
  ].join(' ');
}

/** Builds a secondary loose sketch accent path for layered highlighter depth */
function buildOuterSketchPath(r: HighlightRect): string {
  const pad = 5;
  const x = r.x - pad;
  const y = r.y - pad;
  const w = r.width + pad * 2;
  const h = r.height + pad * 2;
  const rx = Math.min(24, w * 0.2, h * 0.4);
  return [
    `M ${x + rx} ${y + 2}`,
    `Q ${x + w / 2} ${y - 2} ${x + w - rx} ${y + 1}`,
    `Q ${x + w + 2} ${y + 2} ${x + w + 1} ${y + rx}`,
    `Q ${x + w + 2} ${y + h / 2} ${x + w - 1} ${y + h - rx}`,
    `Q ${x + w} ${y + h + 2} ${x + w - rx} ${y + h + 1}`,
    `Q ${x + w / 2} ${y + h + 3} ${x + rx} ${y + h}`,
    `Q ${x - 2} ${y + h - 1} ${x - 1} ${y + h - rx}`,
    `Q ${x - 2} ${y + h / 2} ${x + 1} ${y + rx}`,
    `Q ${x} ${y} ${x + rx} ${y + 2}`,
  ].join(' ');
}

/** Builds a curved hand-drawn arrow pointing from the tooltip card edge to the highlighted target */
function buildArrowPaths(
  rect: HighlightRect,
  cardRect: HighlightRect,
  placeBelow: boolean
): { shaft: string; head: string } {
  const targetCenterX = Math.max(
    40,
    Math.min(window.innerWidth - 40, rect.x + rect.width / 2)
  );
  const cardCenterX = cardRect.x + cardRect.width / 2;

  const startX =
    cardCenterX + Math.max(-70, Math.min(70, (targetCenterX - cardCenterX) * 0.55));
  const startY = placeBelow ? cardRect.y - 4 : cardRect.y + cardRect.height + 4;

  const endX = targetCenterX;
  const endY = placeBelow ? rect.y + rect.height + 10 : rect.y - 10;

  const ctrlX = (startX + endX) / 2 + (targetCenterX >= cardCenterX ? -18 : 18);
  const ctrlY = (startY + endY) / 2;

  const shaft = `M ${startX} ${startY} Q ${ctrlX} ${ctrlY} ${endX} ${endY}`;

  // Compute arrowhead angle from curve tangent near end point
  const dx = endX - ctrlX;
  const dy = endY - ctrlY;
  const angle = Math.atan2(dy, dx);
  const headLen = 12;
  const spread = 0.52;
  const x1 = endX - headLen * Math.cos(angle - spread);
  const y1 = endY - headLen * Math.sin(angle - spread);
  const x2 = endX - headLen * Math.cos(angle + spread);
  const y2 = endY - headLen * Math.sin(angle + spread);
  const head = `M ${x1} ${y1} L ${endX} ${endY} L ${x2} ${y2}`;

  return { shaft, head };
}

export default function TrainingGuide({ onClose }: TrainingGuideProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<HighlightRect | null>(null);
  const [cardRect, setCardRect] = useState<HighlightRect | null>(null);
  const [viewport, setViewport] = useState({
    w: typeof window !== 'undefined' ? window.innerWidth : 390,
    h: typeof window !== 'undefined' ? window.innerHeight : 844,
  });

  // Interactive practice states (safe sandbox — never affects real inventory)
  const [demoBoxes, setDemoBoxes] = useState(2);
  const [demoAction, setDemoAction] = useState<'IN' | 'OUT' | 'AUDIT' | null>(null);
  const [demoTouched, setDemoTouched] = useState(false);

  const cardRef = useRef<HTMLDivElement>(null);
  const currentStep = TOUR_STEPS[stepIndex];
  const progressPct = ((stepIndex + 1) / TOUR_STEPS.length) * 100;

  const measureTarget = useCallback(() => {
    setViewport({ w: window.innerWidth, h: window.innerHeight });

    if (!currentStep.targetSelector) {
      setTargetRect(null);
      return;
    }

    const el = document.querySelector(currentStep.targetSelector) as HTMLElement | null;
    if (!el) {
      setTargetRect(null);
      return;
    }

    const r = el.getBoundingClientRect();
    const pad = currentStep.padding ?? 6;
    const x = Math.max(4, r.left - pad);
    const y = Math.max(4, r.top - pad);
    const maxW = window.innerWidth - x - 4;
    const maxH = window.innerHeight - y - 4;

    setTargetRect({
      x,
      y,
      width: Math.max(0, Math.min(r.width + pad * 2, maxW)),
      height: Math.max(0, Math.min(r.height + pad * 2, maxH)),
    });
  }, [currentStep]);

  // Scroll target smoothly into view and track position changes
  useEffect(() => {
    if (!currentStep.targetSelector) {
      setTargetRect(null);
      return;
    }

    const el = document.querySelector(currentStep.targetSelector) as HTMLElement | null;
    if (el) {
      const style = window.getComputedStyle(el);
      const isFixed = style.position === 'fixed' || style.position === 'sticky';
      if (!isFixed) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }

    measureTarget();
    const t1 = setTimeout(measureTarget, 120);
    const t2 = setTimeout(measureTarget, 320);
    const t3 = setTimeout(measureTarget, 550);

    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [currentStep, measureTarget]);

  // Measure tooltip card box so the hand-drawn arrow connects cleanly to its edge
  useLayoutEffect(() => {
    const measureCard = () => {
      if (!cardRef.current) {
        setCardRect(null);
        return;
      }
      const r = cardRef.current.getBoundingClientRect();
      setCardRect({ x: r.left, y: r.top, width: r.width, height: r.height });
    };
    measureCard();
    const id = requestAnimationFrame(measureCard);
    const t1 = setTimeout(measureCard, 220);
    window.addEventListener('resize', measureCard);
    return () => {
      cancelAnimationFrame(id);
      clearTimeout(t1);
      window.removeEventListener('resize', measureCard);
    };
  }, [stepIndex, targetRect, demoBoxes, demoAction]);

  // Close on Escape key
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleNext = () => {
    if (stepIndex < TOUR_STEPS.length - 1) setStepIndex((i) => i + 1);
    else onClose();
  };

  const handleBack = () => {
    if (stepIndex > 0) setStepIndex((i) => i - 1);
  };

  // Determine whether spotlight tooltip should appear below or above the target
  const isSpotlight = currentStep.kind === 'spotlight' && targetRect !== null;
  const spaceBelow = targetRect ? viewport.h - (targetRect.y + targetRect.height) : 0;
  const spaceAbove = targetRect ? targetRect.y : 0;
  const placeBelow = targetRect ? spaceBelow >= spaceAbove || spaceBelow > 240 : true;

  const arrow =
    isSpotlight && targetRect && cardRect
      ? buildArrowPaths(targetRect, cardRect, placeBelow)
      : null;

  const spotlightCardStyle = isSpotlight && targetRect
    ? placeBelow
      ? {
          top: Math.min(
            viewport.h - 230,
            targetRect.y + targetRect.height + 52
          ),
        }
      : {
          bottom: Math.min(
            viewport.h - 140,
            viewport.h - targetRect.y + 52
          ),
        }
    : undefined;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50"
      aria-modal="true"
      role="dialog"
    >
      {/* Full-Screen Spotlight Cutout + Hand-Drawn Amber Highlight Layer */}
      <svg
        width={viewport.w}
        height={viewport.h}
        viewBox={`0 0 ${viewport.w} ${viewport.h}`}
        className="fixed inset-0 w-full h-full pointer-events-none"
      >
        <defs>
          <mask id="chpl-guide-spotlight-mask">
            <rect x="0" y="0" width={viewport.w} height={viewport.h} fill="white" />
            {isSpotlight && targetRect && (
              <motion.rect
                key={`cutout-${currentStep.id}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                x={targetRect.x}
                y={targetRect.y}
                width={targetRect.width}
                height={targetRect.height}
                rx={currentStep.radius ?? 18}
                fill="black"
              />
            )}
          </mask>
        </defs>

        {/* Soft dark scrim with crisp spotlight cutout over the real UI element */}
        <rect
          x="0"
          y="0"
          width={viewport.w}
          height={viewport.h}
          fill="rgba(22, 22, 18, 0.68)"
          mask="url(#chpl-guide-spotlight-mask)"
        />

        {/* Hand-drawn highlight drawing around the active target area */}
        {isSpotlight && targetRect && (
          <g key={`draw-${currentStep.id}`}>
            {/* Soft outer glow marker stroke */}
            <motion.path
              d={buildOuterSketchPath(targetRect)}
              fill="none"
              stroke="rgba(251, 191, 36, 0.45)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.55, delay: 0.12, ease: 'easeOut' }}
            />
            {/* Primary hand-drawn highlighter loop */}
            <motion.path
              d={buildSketchLoopPath(targetRect)}
              fill="none"
              stroke="#F59E0B"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
            />
            {/* Secondary fine sketch pass */}
            <motion.path
              d={buildSketchLoopPath({
                x: targetRect.x + 1.5,
                y: targetRect.y - 1.5,
                width: targetRect.width,
                height: targetRect.height,
              })}
              fill="none"
              stroke="#FEF08A"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 0.9 }}
              transition={{ duration: 0.55, delay: 0.18, ease: 'easeOut' }}
            />
          </g>
        )}

        {/* Hand-drawn curved arrow pointing from the guide card to the highlighted element */}
        {arrow && (
          <g key={`arrow-${currentStep.id}`}>
            <motion.path
              d={arrow.shaft}
              fill="none"
              stroke="#FBBF24"
              strokeWidth="3.5"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.35, delay: 0.25, ease: 'easeOut' }}
            />
            <motion.path
              d={arrow.head}
              fill="none"
              stroke="#FBBF24"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.22, delay: 0.52, ease: 'easeOut' }}
            />
          </g>
        )}
      </svg>

      {/* Interactive Click Shield (tap scrim outside card to stay safe) */}
      <div
        className="fixed inset-0"
        onClick={() => {
          /* keep guide active until Skip/Done */
        }}
      />

      {/* Guide Card (Anchored beside spotlight OR centered for welcome/practice) */}
      <div
        style={spotlightCardStyle}
        className={cn(
          'fixed left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-[420px] z-10',
          !isSpotlight && 'top-1/2 -translate-y-1/2'
        )}
      >
        <AnimatePresence mode="wait">
          <motion.div
            ref={cardRef}
            key={currentStep.id}
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="bg-natural-screen border-2 border-amber-400 rounded-3xl shadow-2xl overflow-hidden max-h-[82dvh] flex flex-col"
          >
            {/* Header + Progress Bar */}
            <div className="bg-white border-b border-natural-border px-4 pt-3 pb-2.5 space-y-2 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center">
                    <BookOpen className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-extrabold text-natural-text">
                    {stepIndex + 1} {t.guideStepOf} {TOUR_STEPS.length}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[34px] px-2.5 rounded-lg bg-natural-bg text-xs font-bold text-natural-text flex items-center gap-1"
                >
                  <span>{t.guideSkip}</span>
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="h-1.5 w-full bg-natural-bg rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-amber-500 rounded-full"
                  initial={false}
                  animate={{ width: `${progressPct}%` }}
                  transition={{ duration: 0.2 }}
                />
              </div>
            </div>

            {/* Body */}
            <div className="px-4 py-3.5 overflow-y-auto space-y-3">
              {currentStep.kind === 'welcome' ? (
                <div className="space-y-3.5 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-natural-accent text-white flex items-center justify-center mx-auto">
                    <Package className="w-7 h-7" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-xl font-extrabold text-natural-text">
                      {currentStep.title}
                    </h2>
                    <p className="text-sm text-natural-muted leading-snug">
                      {currentStep.description}
                    </p>
                  </div>
                  <div className="space-y-2 text-left">
                    {[
                      { num: '1', label: t.step1Title, Icon: MapPin },
                      { num: '2', label: t.step2Title, Icon: Search },
                      { num: '3', label: 'Count Boxes & Save', Icon: Check },
                    ].map(({ num, label, Icon }) => (
                      <div
                        key={num}
                        className="flex items-center gap-3 p-2.5 rounded-2xl bg-white border border-natural-border"
                      >
                        <span className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" />
                        </span>
                        <span className="text-sm font-bold text-natural-text">
                          {num}. {label}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="bg-amber-50 border border-amber-200 rounded-2xl p-2.5 flex items-center gap-2 text-left">
                    <WifiOff className="w-4 h-4 text-amber-800 shrink-0" />
                    <span className="text-xs font-semibold text-amber-950">
                      {t.syncNoNet}
                    </span>
                  </div>
                </div>
              ) : currentStep.kind === 'practice' ? (
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-extrabold text-natural-text leading-snug">
                        {currentStep.title}
                      </h2>
                      <p className="text-xs text-natural-muted mt-0.5">
                        {currentStep.description}
                      </p>
                    </div>
                    {demoTouched && (
                      <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg inline-flex items-center gap-1 shrink-0">
                        <Check className="w-3 h-3" />
                        {t.guideGoodJob}
                      </span>
                    )}
                  </div>

                  {/* Mini Total Readout */}
                  <div className="bg-white border border-natural-border rounded-2xl p-3 text-center">
                    <div className="text-[11px] font-semibold text-natural-muted">
                      {t.formTotalLabel}
                    </div>
                    <div className="font-mono text-3xl font-bold text-natural-text tabular-nums">
                      {demoBoxes * 12}{' '}
                      <span className="font-sans text-sm font-bold text-natural-muted">
                        PCS
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-natural-muted">
                      {demoBoxes} box × 12 PCS/box
                    </div>
                  </div>

                  {/* Highlighted Box Counter Controls */}
                  <div className="flex items-center gap-2 p-2 rounded-2xl border-2 border-dashed border-amber-400 bg-amber-50/40">
                    <button
                      type="button"
                      onClick={() => {
                        setDemoBoxes((b) => Math.max(0, b - 1));
                        setDemoTouched(true);
                      }}
                      aria-label="Subtract 1 box"
                      className="min-w-[48px] min-h-[48px] rounded-xl bg-white border border-natural-border text-natural-text flex items-center justify-center active:scale-95"
                    >
                      <Minus className="w-5 h-5" />
                    </button>
                    <div className="flex-1 text-center font-mono text-2xl font-bold text-natural-text">
                      {demoBoxes}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDemoBoxes((b) => b + 1);
                        setDemoTouched(true);
                      }}
                      aria-label="Add 1 box"
                      className="min-w-[48px] min-h-[48px] rounded-xl bg-natural-accent text-white flex items-center justify-center active:scale-95"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDemoBoxes((b) => b + 5);
                        setDemoTouched(true);
                      }}
                      className="min-w-[52px] min-h-[48px] rounded-xl bg-white border border-natural-border font-mono text-sm font-bold text-natural-text active:scale-95"
                    >
                      +5
                    </button>
                  </div>

                  {/* Color-coded Stock Actions */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        {
                          id: 'IN',
                          label: t.actionIn,
                          cls: 'bg-emerald-700',
                          Icon: ArrowDownToLine,
                        },
                        {
                          id: 'OUT',
                          label: t.actionOut,
                          cls: 'bg-red-700',
                          Icon: ArrowUpFromLine,
                        },
                        {
                          id: 'AUDIT',
                          label: 'Check',
                          cls: 'bg-blue-700',
                          Icon: ClipboardCheck,
                        },
                      ] as const
                    ).map(({ id, label, cls, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setDemoAction(id);
                          setDemoTouched(true);
                        }}
                        className={cn(
                          'min-h-[50px] px-1.5 rounded-xl text-white text-[11px] font-extrabold flex flex-col items-center justify-center gap-0.5 active:scale-95',
                          cls,
                          demoAction === id && 'ring-2 ring-amber-400 ring-offset-1'
                        )}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <h2 className="text-lg font-extrabold text-natural-text leading-snug">
                    {currentStep.title}
                  </h2>
                  <p className="text-sm text-natural-muted leading-relaxed">
                    {currentStep.description}
                  </p>
                </div>
              )}
            </div>

            {/* Footer Navigation */}
            <div className="bg-white border-t border-natural-border px-3.5 py-2.5 flex items-center gap-2 shrink-0">
              {stepIndex > 0 && (
                <button
                  type="button"
                  onClick={handleBack}
                  className="min-h-[48px] px-4 rounded-xl bg-natural-bg text-natural-text text-sm font-bold flex items-center gap-1 shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{t.guideBack}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleNext}
                className="flex-1 min-h-[48px] rounded-xl bg-natural-accent text-white text-sm font-extrabold flex items-center justify-center gap-1.5 active:scale-[0.99]"
              >
                <span>
                  {stepIndex === TOUR_STEPS.length - 1 ? t.guideFinish : t.guideNext}
                </span>
                {stepIndex < TOUR_STEPS.length - 1 ? (
                  <ArrowRight className="w-4 h-4" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
              </button>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
