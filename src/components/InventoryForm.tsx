import { useState, useEffect, type FormEvent, type ReactNode } from 'react';
import { Product } from '../types';
import { Package, Hash, Type, Ruler, CheckCircle2, X, ClipboardCheck, MapPin, Plus, Minus } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';
import { toast } from 'react-hot-toast';

interface InventoryFormProps {
  product: Product;
  onSubmit: (quantity: number, type: 'IN' | 'OUT' | 'AUDIT', remarks?: string, location?: string) => void;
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
  initialType = 'IN',
  initialRemarks = '',
  initialLocation = '',
  title = "Verify Entry",
  presetLocations = []
}: InventoryFormProps) {
  const [quantity, setQuantity] = useState<string>(initialQuantity ? String(initialQuantity) : '0');
  const [type, setType] = useState<'IN' | 'OUT' | 'AUDIT'>(initialType);
  const [remarks, setRemarks] = useState<string>(initialRemarks);
  const [location, setLocation] = useState<string>(initialLocation);

  // Box Calculator states
  const defaultPcsPerBox = product.pcsPerBox || 10;
  const [numBoxes, setNumBoxes] = useState<string>('');
  const [pcsPerBox, setPcsPerBox] = useState<string>(String(defaultPcsPerBox));
  const [loosePcs, setLoosePcs] = useState<string>('');

  // Auto-fill box and loose pcs based on initial quantity if present
  useEffect(() => {
    if (initialQuantity && initialQuantity > 0) {
      const perBox = product.pcsPerBox || 10;
      const boxes = Math.floor(initialQuantity / perBox);
      const loose = initialQuantity % perBox;
      setNumBoxes(boxes > 0 ? String(boxes) : '');
      setLoosePcs(loose > 0 ? String(loose) : '');
    }
  }, [initialQuantity, product.pcsPerBox]);

  // Auto focus input on mount
  useEffect(() => {
    const input = document.getElementById('boxes-input');
    if (input) {
      input.focus();
    }
  }, []);

  // Synchronize Box Calculator to standard Qty
  useEffect(() => {
    const boxesVal = numBoxes.trim() === '' ? 0 : parseFloat(numBoxes);
    const multiplierVal = pcsPerBox.trim() === '' ? 0 : parseFloat(pcsPerBox);
    const looseVal = loosePcs.trim() === '' ? 0 : parseFloat(loosePcs);

    const calculatedQty = (boxesVal * multiplierVal) + looseVal;
    setQuantity(String(calculatedQty));
  }, [numBoxes, pcsPerBox, loosePcs]);

  const adjustBoxes = (amount: number) => {
    const current = numBoxes === '' ? 0 : parseInt(numBoxes, 10);
    const next = Math.max(0, current + amount);
    setNumBoxes(next === 0 ? '' : String(next));
  };

  const adjustLoose = (amount: number) => {
    const current = loosePcs === '' ? 0 : parseInt(loosePcs, 10);
    const next = Math.max(0, current + amount);
    setLoosePcs(next === 0 ? '' : String(next));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    
    if (!quantity || quantity.trim() === '') {
      toast.error('Please enter a quantity');
      return;
    }

    const val = parseFloat(quantity);
    
    if (isNaN(val) || val <= 0) {
      toast.error('Quantity must be a positive number');
      return;
    }

    onSubmit(val, type, remarks, location);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-natural-accent/30 backdrop-blur-sm"
    >
      <div className="w-full max-w-md bg-natural-screen rounded-[32px] p-6 shadow-2xl border border-natural-border/80 max-h-[92vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-5">
          <h2 className="text-xl font-black text-natural-text uppercase tracking-tight">{title}</h2>
          <button 
            onClick={onCancel}
            className="p-1.5 hover:bg-natural-bg rounded-full transition-colors animate-fade-in"
          >
            <X className="w-5 h-5 text-natural-muted" />
          </button>
        </div>

        <div className="space-y-2.5 mb-5">
          <DetailRow icon={<Hash />} label="Barcode" value={product.barcode} />
          <DetailRow icon={<Package />} label="Product Name" value={product.name} />
          <div className="grid grid-cols-3 gap-2">
            <DetailRow icon={<Type />} label="Category" value={product.category} />
            <DetailRow icon={<Ruler />} label="Unit" value={product.uom} />
            <DetailRow icon={<Hash />} label="Pcs/Box" value={product.pcsPerBox ? String(product.pcsPerBox) : '10'} />
          </div>
        </div>

        <form className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-[10px] font-black text-natural-muted uppercase tracking-[0.25em] ml-2">
              Calculated Total Pieces
            </label>
            <div className={cn(
              "w-full p-6 bg-white rounded-[2rem] border-2 text-center transition-all flex flex-col items-center justify-center shadow-md",
              type === 'IN' ? "border-emerald-500/30 text-emerald-600 bg-emerald-50/20" : 
              type === 'OUT' ? "border-red-500/30 text-red-600 bg-red-50/20" :
              "border-blue-500/30 text-blue-600 bg-blue-50/20"
            )}>
              <div className="font-black tracking-tight leading-none text-5xl">
                {quantity || '0'}<span className="text-xl ml-1 font-bold uppercase text-zinc-400">{product.uom}</span>
              </div>
              <div className="text-[9px] font-black uppercase text-zinc-400 tracking-[0.15em] mt-2 flex items-center gap-1.5">
                <span>(</span>
                <span className="text-zinc-600 font-bold">{numBoxes || '0'} Box</span>
                <span>×</span>
                <span className="text-zinc-600 font-bold">{pcsPerBox || defaultPcsPerBox} Pcs/Box</span>
                <span>)</span>
                <span>+</span>
                <span className="text-zinc-600 font-bold">{loosePcs || '0'} Loose Pcs</span>
              </div>
            </div>
          </div>

          {/* Box Multiplier Calculator Panel */}
          <div className="bg-white/60 border border-natural-border p-4.5 rounded-[2rem] space-y-4 shadow-sm">
            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] font-black text-natural-muted uppercase tracking-[0.2em] flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-natural-accent animate-pulse" />
                Box Input Controller
              </span>
              <span className="text-[9px] font-black text-natural-accent bg-natural-accent/10 px-2 py-0.5 rounded-md uppercase tracking-wider">
                Active Mode
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {/* Box count adjuster */}
              <div className="space-y-1">
                <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-wide text-center">
                  Boxes
                </label>
                <div className="flex items-center bg-zinc-50 border border-zinc-200 focus-within:border-natural-accent rounded-xl p-1 shadow-inner transition-colors">
                  <button
                    type="button"
                    onClick={() => adjustBoxes(-1)}
                    className="p-1 text-zinc-500 hover:text-black hover:bg-zinc-200/50 rounded-lg transition-colors active:scale-95"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    id="boxes-input"
                    type="number"
                    inputMode="numeric"
                    placeholder="0"
                    value={numBoxes}
                    onChange={(e) => setNumBoxes(e.target.value)}
                    className="w-full text-center font-black text-sm bg-transparent outline-none p-0.5"
                  />
                  <button
                    type="button"
                    onClick={() => adjustBoxes(1)}
                    className="p-1 text-zinc-500 hover:text-black hover:bg-zinc-200/50 rounded-lg transition-colors active:scale-95"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Pcs/Box static multiplier definition */}
              <div className="space-y-1">
                <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-wide text-center">
                  Pcs/Box
                </label>
                <div className="flex items-center bg-zinc-50/50 border border-zinc-100 rounded-xl p-1.5 justify-center">
                  <input
                    type="number"
                    inputMode="numeric"
                    placeholder={String(defaultPcsPerBox)}
                    value={pcsPerBox}
                    onChange={(e) => setPcsPerBox(e.target.value)}
                    className="w-full text-center font-black text-sm bg-transparent outline-none text-natural-accent"
                  />
                </div>
              </div>

              {/* Loose standard count level */}
              <div className="space-y-1">
                <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-wide text-center">
                  Loose Pcs
                </label>
                <div className="flex items-center bg-zinc-50 border border-zinc-200 focus-within:border-natural-accent rounded-xl p-1 shadow-inner transition-colors">
                  <button
                    type="button"
                    onClick={() => adjustLoose(-1)}
                    className="p-1 text-zinc-500 hover:text-black hover:bg-zinc-200/50 rounded-lg transition-colors active:scale-95"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    inputMode="numeric"
                    placeholder="0"
                    value={loosePcs}
                    onChange={(e) => setLoosePcs(e.target.value)}
                    className="w-full text-center font-black text-sm bg-transparent outline-none p-0.5"
                  />
                  <button
                    type="button"
                    onClick={() => adjustLoose(1)}
                    className="p-1 text-zinc-500 hover:text-black hover:bg-zinc-200/50 rounded-lg transition-colors active:scale-95"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Box Adjust Preset Shortcuts */}
            <div className="space-y-2 pt-2 border-t border-zinc-100">
              <div className="text-[9px] font-black text-zinc-400 uppercase tracking-widest pl-1">
                Quick Box Increments
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[24, 12, 6, 10].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => adjustBoxes(amt)}
                    className="py-1.5 px-2 bg-zinc-50 hover:bg-zinc-100 hover:border-zinc-300 active:scale-95 border border-zinc-200 rounded-lg text-[10px] font-black text-zinc-600 transition-all flex items-center justify-center gap-0.5 leading-none"
                  >
                    +{amt} {amt === 1 ? 'Box' : 'Boxes'}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Loose Pcs Adjust Preset Shortcuts */}
            <div className="space-y-2">
              <div className="text-[9px] font-black text-zinc-400 uppercase tracking-widest pl-1">
                Quick Loose Increments
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 5, 10, 25].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => adjustLoose(amt)}
                    className="py-1.5 px-2 bg-zinc-50 hover:bg-zinc-100 hover:border-zinc-300 active:scale-95 border border-zinc-200 rounded-lg text-[10px] font-black text-zinc-600 transition-all flex items-center justify-center gap-0.5 leading-none"
                  >
                    +{amt} Pcs
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="location-input" className="block text-[10px] font-black text-natural-muted uppercase tracking-[0.2em] ml-2">
              Storage/Bin Location
            </label>
            <div className="relative">
              <input
                id="location-input"
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Specify warehouse location..."
                className="w-full p-4 pl-12 bg-white rounded-2xl border-2 border-natural-border outline-none focus:border-natural-accent font-bold text-xs shadow-inner transition-all hover:border-natural-muted/30"
              />
              <MapPin className="w-4 h-4 text-natural-muted absolute left-4 top-1/2 -translate-y-1/2" />
            </div>
            
            {presetLocations && presetLocations.length > 0 && (
              <div className="flex flex-wrap gap-1 bg-zinc-50 p-1.5 rounded-xl border border-zinc-100 max-h-24 overflow-y-auto">
                {presetLocations.map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => setLocation(loc)}
                    className={cn(
                      "px-2.5 py-1 text-[8px] font-black uppercase tracking-wider rounded-lg border transition-all",
                      location === loc 
                        ? "bg-natural-accent border-natural-accent text-white" 
                        : "bg-white border-zinc-200 text-zinc-500 hover:border-zinc-300 hover:text-zinc-700"
                    )}
                  >
                    {loc}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="remarks-input" className="block text-[10px] font-black text-natural-muted uppercase tracking-[0.2em] ml-2">
              Remarks (Optional)
            </label>
            <textarea
              id="remarks-input"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Add notes..."
              rows={2}
              className="w-full p-4 bg-white rounded-2xl border-2 border-natural-border outline-none focus:border-natural-accent transition-all text-sm font-medium resize-none"
            />
          </div>

          <div className="pt-4 flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  const val = parseFloat(quantity);
                  if (!val || val <= 0) {
                    toast.error('Enter valid quantity');
                    return;
                  }
                  onSubmit(val, 'IN', remarks, location);
                }}
                disabled={isSubmitting}
                className={cn(
                  "py-4 rounded-2xl font-black text-sm flex flex-col items-center justify-center gap-1 transition-all uppercase tracking-widest shadow-lg",
                  "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20 active:scale-95",
                  "disabled:opacity-50 disabled:cursor-not-allowed"
                )}
              >
                <div className="text-[10px] opacity-70">Log As</div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5" />
                  Put (IN)
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  const val = parseFloat(quantity);
                  if (!val || val <= 0) {
                    toast.error('Enter valid quantity');
                    return;
                  }
                  onSubmit(val, 'OUT', remarks, location);
                }}
                disabled={isSubmitting}
                className={cn(
                  "py-4 rounded-2xl font-black text-sm flex flex-col items-center justify-center gap-1 transition-all uppercase tracking-widest shadow-lg",
                  "bg-red-600 hover:bg-red-700 text-white shadow-red-600/20 active:scale-95",
                  "disabled:opacity-50 disabled:cursor-not-allowed"
                )}
              >
                <div className="text-[10px] opacity-70">Log As</div>
                <div className="flex items-center gap-2">
                  <X className="w-5 h-5" />
                  Take (OUT)
                </div>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                const val = parseFloat(quantity);
                if (!val || val <= 0) {
                  toast.error('Enter valid quantity');
                  return;
                }
                onSubmit(val, 'AUDIT', remarks, location);
              }}
              disabled={isSubmitting}
              className={cn(
                "w-full py-4 rounded-2xl font-black text-sm flex flex-col items-center justify-center gap-1 transition-all uppercase tracking-widest shadow-lg",
                "bg-blue-600 hover:bg-blue-700 text-white shadow-blue-600/20 active:scale-95",
                "disabled:opacity-50 disabled:cursor-not-allowed"
              )}
            >
              <div className="text-[10px] opacity-70">Set Absolute Count</div>
              <div className="flex items-center gap-2">
                <ClipboardCheck className="w-5 h-5" />
                Stock Take (AUDIT)
              </div>
            </button>
          </div>
        </form>
      </div>
    </motion.div>
  );
}

function DetailRow({ icon, label, value }: { icon: ReactNode, label: string, value: string }) {
  return (
    <div className="flex items-center gap-4 p-3 bg-white rounded-xl border border-natural-border/50 shadow-sm">
      <div className="p-2 bg-natural-bg rounded-lg text-natural-accent">
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-[9px] font-black text-natural-muted uppercase tracking-widest">{label}</div>
        <div className="font-bold text-natural-text truncate leading-tight">{value}</div>
      </div>
    </div>
  );
}
