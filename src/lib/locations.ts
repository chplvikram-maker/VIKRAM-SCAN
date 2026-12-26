export const PRESET_LOCATIONS: string[] = [
  'A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08',
  'B01', 'B02', 'B03', 'B04', 'B05', 'B06', 'B07',
  'C01', 'C02', 'C03', 'C04', 'C05', 'C06', 'C07', 'C08', 'C09', 'C10',
  'D01', 'D02', 'D03', 'D04', 'D05', 'D06', 'D07', 'D08', 'D09', 'D10', 'D11', 'D12', 'D13', 'D14', 'D15', 'D16', 'D17',
  'PA01', 'PA02', 'PA03', 'PA04', 'PA05', 'PA06', 'PA07', 'PA08', 'PA09', 'PA10', 'PA11', 'PA12', 'PA13', 'PA14', 'PA15', 'PA16', 'PA17', 'PA18', 'PA19', 'PA20', 'PA21', 'PA22', 'PA23', 'PA24', 'PA25',
  'PB01', 'PB02', 'PB03', 'PB04', 'PB05', 'PB06', 'PB07', 'PB08', 'PB09', 'PB10', 'PB11', 'PB12', 'PB13', 'PB14', 'PB15', 'PB16', 'PB17', 'PB18', 'PB19', 'PB20', 'PB21', 'PB22', 'PB23', 'PB24',
  'PC01', 'PC02', 'PC03', 'PC04', 'PC05', 'PC06', 'PC07', 'PC08', 'PC09', 'PC10', 'PC11', 'PC12', 'PC13', 'PC14', 'PC15', 'PC16', 'PC17', 'PC18', 'PC19', 'PC20', 'PC21', 'PC22', 'PC23', 'PC24',
  'PD01', 'PD02', 'PD03', 'PD04', 'PD05', 'PD06', 'PD07', 'PD08', 'PD09', 'PD10', 'PD11', 'PD12', 'PD13', 'PD14', 'PD15', 'PD16', 'PD17', 'PD18', 'PD19', 'PD20', 'PD21', 'PD22', 'PD23', 'PD24', 'PD25', 'PD26', 'PD27', 'PD28', 'PD29', 'PD30', 'PD31', 'PD32', 'PD33', 'PD34', 'PD35',
];

/**
 * Normalize shorthand rack labels (e.g. "A1" -> "A01", "c6" -> "C06")
 * so capacity checks and history grouping match reliably.
 */
export function normalizeLocationCode(location?: string): string {
  const clean = (location || '').trim().toUpperCase();
  if (!clean || clean === 'NO RACK' || clean === 'UNASSIGNED' || clean === 'UNASSIGNED ZONE') {
    return 'NO RACK';
  }
  const match = clean.match(/^([A-Z]+)(\d+)$/);
  if (!match) return clean;
  const [, prefix, numStr] = match;
  const num = parseInt(numStr, 10);
  if (Number.isNaN(num)) return clean;
  return `${prefix}${String(num).padStart(2, '0')}`;
}

/**
 * Capacity rules (no blocking restriction on entry):
 * - A01 through C06 (A01–A08, B01–B07, C01–C06): 600 boxes per location
 * - All other locations: 200 boxes per location
 */
export function getLocationCapacity(location?: string): number {
  const code = normalizeLocationCode(location);
  const match = code.match(/^([A-Z]+)(\d+)$/);
  if (!match) return 200;
  const [, prefix, numStr] = match;
  const num = parseInt(numStr, 10);
  if (prefix === 'A' && num >= 1 && num <= 8) return 600;
  if (prefix === 'B' && num >= 1 && num <= 7) return 600;
  if (prefix === 'C' && num >= 1 && num <= 6) return 600;
  return 200;
}

export type LocationFillStatus = 'empty' | 'partial' | 'full';

export function getLocationStatus(boxes: number, capacity: number): LocationFillStatus {
  if (boxes <= 0) return 'empty';
  if (boxes >= capacity) return 'full';
  return 'partial';
}

export function formatBoxes(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}
