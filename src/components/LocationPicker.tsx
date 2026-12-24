import { MapPin, Check } from 'lucide-react';
import { cn } from '../lib/utils';
import { TEXT as t } from '../lib/i18n';

interface LocationPickerProps {
  value: string;
  onChange: (location: string) => void;
  onSelect?: (location: string) => void;
  presetLocations: string[];
  compact?: boolean;
}

export default function LocationPicker({
  value,
  onChange,
  onSelect,
  presetLocations,
  compact = false,
}: LocationPickerProps) {
  return (
    <div className="space-y-3">
      {/* All Rack Locations Grid (no A/B/C/D tab picker) */}
      {presetLocations.length > 0 && (
        <div
          className={cn(
            'grid grid-cols-4 gap-2 overflow-y-auto pr-0.5',
            compact ? 'max-h-56' : 'max-h-64'
          )}
        >
          {presetLocations.map((loc) => {
            const isSelected = value.trim().toUpperCase() === loc.toUpperCase();
            return (
              <button
                key={loc}
                type="button"
                onClick={() => {
                  onChange(loc);
                  onSelect?.(loc);
                }}
                className={cn(
                  'min-h-[48px] rounded-xl font-mono text-sm font-bold border transition-colors flex items-center justify-center gap-1 active:scale-95',
                  isSelected
                    ? 'bg-natural-accent text-white border-natural-accent'
                    : 'bg-white text-natural-text border-natural-border active:bg-natural-bg'
                )}
              >
                {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                <span className="truncate">{loc}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Custom Rack Input */}
      <div className="space-y-1.5 pt-1">
        <label className="block text-xs font-semibold text-natural-muted">
          {t.step1CustomLabel}
        </label>
        <div className="relative">
          <MapPin className="w-5 h-5 text-natural-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            placeholder={t.step1CustomPlaceholder}
            className="w-full min-h-[50px] pl-11 pr-4 bg-white border border-natural-border rounded-xl font-mono text-base font-semibold text-natural-text placeholder:font-sans placeholder:font-normal placeholder:text-natural-muted/70 focus:border-natural-accent outline-none"
          />
        </div>
      </div>
    </div>
  );
}
