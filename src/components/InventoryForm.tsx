import { useState, useEffect } from 'react';
import { Product } from '../types';
import {
  X,
  Plus,
  Minus,
  MapPin,
  ArrowDownToLine,
  ArrowUpFromLine,
  ClipboardCheck,
  RotateCcw,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { toast } from 'react-hot-toast';
import LocationPicker from './LocationPicker';
import { TEXT as t } from '../lib/i18n';

interface InventoryFormProps {
  product: Product;
  onSubmit: (
    quantity: number,
    type: 'IN' | 'OUT' | 'AUDIT',
    remarks?: string,
    location?: string
  ) => void;
  onCancel: () => void;
  isSubmitting: boolean;
  initialQuantity?: number;
  initialType?: 'IN' | 'OUT' | 'AUDIT';
  initialRemarks?: string;
  initialLocation?: string;
  title?: string;
  presetLocations?: string[];
}

export default function InventoryForm({
  product,
  onSubmit,
  onCancel,
  isSubmitting,
  initialQuantity,
  initialRemarks = '',
  initialLocation = '',
  title,
  presetLocations = [],
}: InventoryFormProps) {
  const defaultPcsPerBox = product.pcsPerBox || 10;

  const [numBoxes, setNumBoxes] = useState<string>(() => {
    if (initialQuantity && initialQuantity > 0) {
      const boxes = Math.round(initialQuantity / defaultPcsPerBox);
      return boxes > 0 ? String(boxes) : '';
    }
    return '';
  });
  const [pcsPerBox, setPcsPerBox] = useState<string>(String(defaultPcsPerBox));
  const [editingPerBox, setEditingPerBox] = useState(false);

  const [location, setLocation] = useState<string>(initialLocation);
  const [showRackPicker, setShowRackPicker] = useState(false);
  const [remarks, setRemarks] = useState<string>(initialRemarks);

  const boxesNum = Math.max(0, parseInt(numBoxes, 10) || 0);
  const perBoxNum = Math.max(1, parseInt(pcsPerBox, 10) || defaultPcsPerBox);
  const totalQty = boxesNum * perBoxNum;

  // Prevent background page scroll while bottom sheet is open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const adjustBoxes = (delta: number) => {
    const next = Math.max(0, boxesNum + delta);
    setNumBoxes(next === 0 ? '' : String(next));
  };

  const resetAll = () => {
    setNumBoxes('');
  };

  const handleAction = (actionType: 'IN' | 'OUT' | 'AUDIT') => {
    if (isSubmitting) return;
    if (totalQty <= 0) {
      toast.error(t.errZeroQty);
      return;
    }
    const cleanLoc = location.trim().toUpperCase();
    if (!cleanLoc) {
      toast.error(t.errNoPlace);
      setShowRackPicker(true);
      return;
    }
    onSubmit(totalQty, actionType, remarks.trim(), cleanLoc);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onCancel();
      }}
    >
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 32, stiffness: 320 }}
        className="w-full max-w-md bg-natural-screen rounded-t-3xl border-t border-x border-natural-border max-h-[92dvh] flex flex-col overflow-hidden pb-safe"
      >
        {/* Drag Handle & Header */}
        <div className="px-4 pt-2.5 pb-3 border-b border-natural-border bg-white shrink-0">
          <div className="w-10 h-1 rounded-full bg-natural-border mx-auto mb-2.5" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-natural-muted">
                {title || t.formNewTitle}
              </div>
              <h2 className="text-lg font-extrabold text-natural-text leading-snug break-words mt-0.5">
                {product.name}
              </h2>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-xs text-natural-muted font-mono">
                <span>{product.barcode}</span>
                {product.category && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-sans">{product.category}</span>
                  </>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onCancel}
              aria-label="Close"
              disabled={isSubmitting}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-natural-bg text-natural-text flex items-center justify-center shrink-0 active:scale-95"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <form
          onSubmit={(e) => e.preventDefault()}
          className="flex-1 overflow-y-auto px-4 py-4 space-y-4"
        >
          {/* Total Pieces Summary Box */}
          <div className="bg-white border border-natural-border rounded-2xl p-4 text-center space-y-1">
            <div className="text-xs font-semibold text-natural-muted">
              {t.formTotalLabel}
            </div>
            <div className="font-mono text-5xl font-bold text-natural-text tracking-tight leading-none tabular-nums">
              {totalQty.toLocaleString()}
              <span className="font-sans text-lg font-bold text-natural-muted ml-2">
                {product.uom}
              </span>
            </div>
            <div className="text-xs text-natural-muted pt-1 font-mono">
              {boxesNum} box × {perBoxNum} {product.uom}/box
            </div>
            {totalQty > 0 && (
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex items-center gap-1 mt-1.5 text-xs font-bold text-red-700 px-3 py-1.5 rounded-lg bg-red-50 active:bg-red-100"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t.formResetZero}
              </button>
            )}
          </div>

          {/* Full Boxes Counter */}
          <div className="bg-white border border-natural-border rounded-2xl p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="boxes-input"
                className="text-sm font-bold text-natural-text"
              >
                {t.formBoxes}
              </label>

              {/* Inline Per Box Control */}
              <div className="flex items-center gap-1.5">
                {editingPerBox ? (
                  <>
                    <span className="text-xs text-natural-muted font-semibold">
                      {t.formPerBox}:
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={pcsPerBox}
                      onChange={(e) => setPcsPerBox(e.target.value)}
                      className="w-16 h-9 rounded-lg border border-natural-accent bg-natural-screen text-center font-mono text-sm font-bold outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setEditingPerBox(false)}
                      className="h-9 px-2.5 rounded-lg bg-natural-accent text-white text-xs font-bold"
                    >
                      {t.formDonePerBox}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditingPerBox(true)}
                    className="h-8 px-2.5 rounded-lg bg-natural-bg text-xs font-semibold text-natural-text"
                  >
                    {perBoxNum} {product.uom}/Box · {t.formChangePerBox}
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => adjustBoxes(-1)}
                aria-label="Subtract 1 box"
                className="min-w-[56px] min-h-[56px] rounded-2xl bg-natural-bg active:bg-natural-border text-natural-text flex items-center justify-center shrink-0 active:scale-95"
              >
                <Minus className="w-6 h-6" />
              </button>
              <input
                id="boxes-input"
                type="number"
                inputMode="numeric"
                placeholder="0"
                value={numBoxes}
                onChange={(e) => setNumBoxes(e.target.value)}
                className="flex-1 min-h-[56px] rounded-2xl border border-natural-border bg-natural-screen focus:border-natural-accent text-center font-mono text-2xl font-bold text-natural-text outline-none"
              />
              <button
                type="button"
                onClick={() => adjustBoxes(1)}
                aria-label="Add 1 box"
                className="min-w-[56px] min-h-[56px] rounded-2xl bg-natural-accent active:opacity-90 text-white flex items-center justify-center shrink-0 active:scale-95"
              >
                <Plus className="w-6 h-6" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {[1, 5, 10, 20].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => adjustBoxes(amt)}
                  className="min-h-[44px] rounded-xl bg-natural-screen border border-natural-border active:bg-natural-bg font-mono text-sm font-bold text-natural-text active:scale-95"
                >
                  +{amt}
                </button>
              ))}
            </div>
          </div>

          {/* Rack Location Selector */}
          <div className="bg-white border border-natural-border rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <MapPin className="w-4 h-4 text-natural-accent shrink-0" />
                <span className="text-sm font-bold text-natural-text">
                  {t.formPlaceLabel}:
                </span>
                <span className="font-mono text-base font-bold text-natural-accent truncate">
                  {location || t.unassigned}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowRackPicker((v) => !v)}
                className="min-h-[40px] px-3.5 rounded-xl bg-natural-bg text-xs font-bold text-natural-text shrink-0"
              >
                {showRackPicker ? t.step1Close : t.step1Change}
              </button>
            </div>

            <AnimatePresence initial={false}>
              {showRackPicker && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.14 }}
                  className="pt-2 border-t border-natural-border/70"
                >
                  <LocationPicker
                    value={location}
                    onChange={setLocation}
                    onSelect={() => setShowRackPicker(false)}
                    presetLocations={presetLocations}
                    compact
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Optional Note */}
          <div className="space-y-1.5">
            <label
              htmlFor="remarks-input"
              className="block text-sm font-bold text-natural-text px-1"
            >
              {t.formNoteLabel}
            </label>
            <input
              id="remarks-input"
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder={t.formNotePlaceholder}
              className="w-full min-h-[50px] px-4 bg-white border border-natural-border focus:border-natural-accent rounded-2xl text-base text-natural-text placeholder:text-natural-muted/70 outline-none"
            />
          </div>

          {/* Step 3: Action Buttons */}
          <div className="space-y-2.5 pt-1 pb-2">
            <div className="text-sm font-bold text-natural-text px-1">
              {t.formChooseAction}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleAction('IN')}
                className={cn(
                  'min-h-[68px] px-3 py-3 rounded-2xl bg-emerald-700 active:bg-emerald-800 text-white flex flex-col items-center justify-center gap-0.5 active:scale-[0.98] transition-transform',
                  'disabled:opacity-50'
                )}
              >
                <span className="flex items-center gap-1.5 text-base font-extrabold">
                  <ArrowDownToLine className="w-5 h-5" />
                  {t.actionIn}
                </span>
                <span className="text-xs opacity-90">{t.actionInHint}</span>
              </button>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleAction('OUT')}
                className={cn(
                  'min-h-[68px] px-3 py-3 rounded-2xl bg-red-700 active:bg-red-800 text-white flex flex-col items-center justify-center gap-0.5 active:scale-[0.98] transition-transform',
                  'disabled:opacity-50'
                )}
              >
                <span className="flex items-center gap-1.5 text-base font-extrabold">
                  <ArrowUpFromLine className="w-5 h-5" />
                  {t.actionOut}
                </span>
                <span className="text-xs opacity-90">{t.actionOutHint}</span>
              </button>
            </div>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleAction('AUDIT')}
              className={cn(
                'w-full min-h-[58px] px-4 py-3 rounded-2xl bg-blue-700 active:bg-blue-800 text-white flex items-center justify-center gap-2 active:scale-[0.98] transition-transform',
                'disabled:opacity-50'
              )}
            >
              <ClipboardCheck className="w-5 h-5 shrink-0" />
              <span className="text-base font-extrabold">{t.actionAudit}</span>
              <span className="text-xs opacity-90">({t.actionAuditHint})</span>
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
