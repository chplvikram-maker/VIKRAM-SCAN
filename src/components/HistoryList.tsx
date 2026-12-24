import { useState, useMemo } from 'react';
import { HistoryEntry } from '../types';
import {
  Clock,
  Edit2,
  Search,
  ArrowUpDown,
  Calendar,
  Hash,
  Filter,
  X,
  MapPin,
  Download,
  TrendingUp,
  TrendingDown,
  Layers,
  Box,
  ChevronDown,
  ClipboardCheck,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { toast } from 'react-hot-toast';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { TEXT as t } from '../lib/i18n';

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: {
      fullName: string;
      barcode: string;
      quantity: number;
      unit?: string;
    };
  }>;
}

const ChartTooltip = ({ active, payload }: CustomTooltipProps) => {
  if (active && payload && payload.length > 0) {
    const data = payload[0].payload;
    return (
      <div className="bg-white border border-natural-border p-3 rounded-xl shadow-lg text-xs">
        <p className="font-bold text-natural-text leading-snug">{data.fullName}</p>
        <p className="font-mono text-natural-muted mt-0.5">{data.barcode}</p>
        <p className="font-mono font-bold text-sm text-natural-text mt-1">
          {data.quantity.toLocaleString()} {data.unit || 'PCS'}
        </p>
      </div>
    );
  }
  return null;
};

interface HistoryListProps {
  entries: HistoryEntry[];
  onEditLast: () => void;
  mode: 'activity' | 'summary';
  onGoToEntry?: () => void;
}

interface ItemStockAllocation {
  locationName: string;
  in: number;
  out: number;
  lastAudit: number | null;
  net: number;
}

interface ItemStockSummary {
  barcode: string;
  name: string;
  category: string;
  in: number;
  out: number;
  lastAudit: number | null;
  uom: string;
  netStock: number;
  locations: Record<string, ItemStockAllocation>;
}

interface LocationStockSummary {
  locationName: string;
  items: Array<{
    barcode: string;
    name: string;
    category: string;
    in: number;
    out: number;
    lastAudit: number | null;
    uom: string;
    netStock: number;
  }>;
  totalIn: number;
  totalOut: number;
  uniqueItemsCount: number;
}

type SortField = 'date' | 'quantity';
type SortOrder = 'asc' | 'desc';

export default function HistoryList({
  entries,
  onEditLast,
  mode,
  onGoToEntry,
}: HistoryListProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedType, setSelectedType] = useState<string>('All');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [showFilters, setShowFilters] = useState(false);

  const [summaryTab, setSummaryTab] = useState<'item' | 'location'>('item');
  const [reportPeriod, setReportPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  const categories = useMemo(() => {
    const cats = new Set(entries.map((e) => e.category).filter(Boolean));
    return ['All', ...Array.from(cats)].sort();
  }, [entries]);

  const filteredAndSortedEntries = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    const filtered = entries.filter((entry) => {
      const matchesSearch =
        !term ||
        entry.name.toLowerCase().includes(term) ||
        entry.barcode.toLowerCase().includes(term) ||
        (entry.location || '').toLowerCase().includes(term);

      const matchesCategory =
        selectedCategory === 'All' || entry.category === selectedCategory;

      const matchesType = selectedType === 'All' || entry.type === selectedType;

      let matchesDate = true;
      if (startDate || endDate) {
        const entryDate = new Date(entry.date).setHours(0, 0, 0, 0);
        if (startDate) {
          const start = new Date(startDate).setHours(0, 0, 0, 0);
          if (entryDate < start) matchesDate = false;
        }
        if (endDate) {
          const end = new Date(endDate).setHours(23, 59, 59, 999);
          if (entryDate > end) matchesDate = false;
        }
      }

      return matchesSearch && matchesCategory && matchesType && matchesDate;
    });

    return [...filtered].sort((a, b) => {
      if (sortField === 'date') {
        const dateA = new Date(a.date).getTime();
        const dateB = new Date(b.date).getTime();
        return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
      }
      return sortOrder === 'desc'
        ? b.quantity - a.quantity
        : a.quantity - b.quantity;
    });
  }, [
    entries,
    searchQuery,
    sortField,
    sortOrder,
    selectedCategory,
    selectedType,
    startDate,
    endDate,
  ]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedType('All');
    setStartDate('');
    setEndDate('');
    setSortField('date');
    setSortOrder('desc');
  };

  const stats = useMemo(() => {
    return filteredAndSortedEntries.reduce(
      (acc, curr) => {
        if (curr.type === 'OUT') acc.out += curr.quantity;
        else if (curr.type === 'IN') acc.in += curr.quantity;
        else if (curr.type === 'AUDIT') acc.auditCount++;
        return acc;
      },
      { in: 0, out: 0, auditCount: 0 }
    );
  }, [filteredAndSortedEntries]);

  const reportStats = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    ).getTime();
    const startOfWeek = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 6
    ).getTime();
    const startOfMonth = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 29
    ).getTime();

    const buckets = {
      daily: { in: 0, out: 0, audit: 0 },
      weekly: { in: 0, out: 0, audit: 0 },
      monthly: { in: 0, out: 0, audit: 0 },
    };

    entries.forEach((entry) => {
      const entryTime = new Date(entry.date).getTime();
      const qty = entry.quantity;
      const addTo = (b: { in: number; out: number; audit: number }) => {
        if (entry.type === 'IN') b.in += qty;
        else if (entry.type === 'OUT') b.out += qty;
        else if (entry.type === 'AUDIT') b.audit++;
      };
      if (entryTime >= startOfToday) addTo(buckets.daily);
      if (entryTime >= startOfWeek) addTo(buckets.weekly);
      if (entryTime >= startOfMonth) addTo(buckets.monthly);
    });

    return {
      daily: { ...buckets.daily, totalMoved: buckets.daily.in + buckets.daily.out },
      weekly: { ...buckets.weekly, totalMoved: buckets.weekly.in + buckets.weekly.out },
      monthly: { ...buckets.monthly, totalMoved: buckets.monthly.in + buckets.monthly.out },
    };
  }, [entries]);

  const parsedStockData = useMemo(() => {
    const itemSummary: Record<string, ItemStockSummary> = {};
    const locSummary: Record<string, LocationStockSummary> = {};

    entries.forEach((entry) => {
      const barcode = entry.barcode;
      const itemName = entry.name;
      const category = entry.category || 'General';
      const uom = entry.uom || 'PCS';
      const loc = (entry.location || 'NO RACK').toUpperCase().trim();
      const qty = entry.quantity;
      const type = entry.type;

      if (!itemSummary[barcode]) {
        itemSummary[barcode] = {
          barcode,
          name: itemName,
          category,
          in: 0,
          out: 0,
          lastAudit: null,
          uom,
          netStock: 0,
          locations: {},
        };
      }

      const item = itemSummary[barcode];
      if (!item.locations[loc]) {
        item.locations[loc] = {
          locationName: loc,
          in: 0,
          out: 0,
          lastAudit: null,
          net: 0,
        };
      }
      const itemLoc = item.locations[loc];

      if (type === 'IN') {
        item.in += qty;
        itemLoc.in += qty;
      } else if (type === 'OUT') {
        item.out += qty;
        itemLoc.out += qty;
      } else if (type === 'AUDIT') {
        item.lastAudit = qty;
        itemLoc.lastAudit = qty;
      }

      if (!locSummary[loc]) {
        locSummary[loc] = {
          locationName: loc,
          items: [],
          totalIn: 0,
          totalOut: 0,
          uniqueItemsCount: 0,
        };
      }
    });

    Object.values(itemSummary).forEach((item) => {
      item.netStock = item.lastAudit !== null ? item.lastAudit : item.in - item.out;
      (Object.values(item.locations) as ItemStockAllocation[]).forEach((itemLoc) => {
        itemLoc.net =
          itemLoc.lastAudit !== null ? itemLoc.lastAudit : itemLoc.in - itemLoc.out;
      });
    });

    Object.values(itemSummary).forEach((item) => {
      Object.entries(item.locations).forEach(([locName, itemLoc]) => {
        const loc = locSummary[locName];
        if (loc) {
          loc.items.push({
            barcode: item.barcode,
            name: item.name,
            category: item.category,
            in: itemLoc.in,
            out: itemLoc.out,
            lastAudit: itemLoc.lastAudit,
            uom: item.uom,
            netStock: itemLoc.net,
          });
          loc.totalIn += itemLoc.in;
          loc.totalOut += itemLoc.out;
        }
      });
    });

    Object.values(locSummary).forEach((loc) => {
      loc.uniqueItemsCount = loc.items.length;
    });

    return {
      items: Object.values(itemSummary),
      locations: Object.values(locSummary),
    };
  }, [entries]);

  const stockSummary = parsedStockData.items;

  const topInMoving = useMemo(() => {
    return [...stockSummary]
      .filter((item) => item.in > 0)
      .sort((a, b) => b.in - a.in)
      .slice(0, 5)
      .map((item) => ({
        name: item.name.length > 12 ? item.name.slice(0, 11) + '..' : item.name,
        fullName: item.name,
        quantity: item.in,
        barcode: item.barcode,
        unit: item.uom,
      }));
  }, [stockSummary]);

  const topOutMoving = useMemo(() => {
    return [...stockSummary]
      .filter((item) => item.out > 0)
      .sort((a, b) => b.out - a.out)
      .slice(0, 5)
      .map((item) => ({
        name: item.name.length > 12 ? item.name.slice(0, 11) + '..' : item.name,
        fullName: item.name,
        quantity: item.out,
        barcode: item.barcode,
        unit: item.uom,
      }));
  }, [stockSummary]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (selectedCategory !== 'All') count++;
    if (selectedType !== 'All') count++;
    if (startDate) count++;
    if (endDate) count++;
    if (searchQuery.trim()) count++;
    return count;
  }, [selectedCategory, selectedType, startDate, endDate, searchQuery]);

  const handleExportCSV = (exportType: 'log' | 'balance' | 'report') => {
    let headers: string[] = [];
    let rows: string[][] = [];
    let filename = '';
    const todayStr = new Date().toISOString().split('T')[0];

    if (exportType === 'log') {
      headers = [
        'ID',
        'Date & Time',
        'Code',
        'Item Name',
        'Group',
        'Type (IN / OUT / AUDIT)',
        'Quantity',
        'Unit',
        'Rack Place',
        'Note',
      ];
      rows = entries.map((entry) => [
        entry.id,
        new Date(entry.date).toLocaleString(),
        entry.barcode,
        entry.name,
        entry.category || 'General',
        entry.type,
        String(entry.quantity),
        entry.uom || 'PCS',
        entry.location || 'NO RACK',
        entry.remarks || '',
      ]);
      filename = `ChplBottle_Log_${todayStr}.csv`;
    } else if (exportType === 'balance') {
      headers = [
        'Code',
        'Item Name',
        'Group',
        'Rack Place',
        'In',
        'Out',
        'Last Check',
        'Left Now',
        'Unit',
      ];
      parsedStockData.items.forEach((item) => {
        const locs = Object.values(item.locations) as ItemStockAllocation[];
        if (locs.length === 0) {
          rows.push([
            item.barcode,
            item.name,
            item.category,
            'NO RACK',
            String(item.in),
            String(item.out),
            item.lastAudit !== null ? String(item.lastAudit) : '-',
            String(item.netStock),
            item.uom,
          ]);
        } else {
          locs.forEach((loc) => {
            rows.push([
              item.barcode,
              item.name,
              item.category,
              loc.locationName,
              String(loc.in),
              String(loc.out),
              loc.lastAudit !== null ? String(loc.lastAudit) : '-',
              String(loc.net),
              item.uom,
            ]);
          });
        }
      });
      filename = `ChplBottle_Stock_${todayStr}.csv`;
    } else {
      headers = [
        'Section',
        'Code',
        'Item Name',
        'Group',
        'Type',
        'Quantity',
        'Rack Place',
        'Date & Details',
      ];
      rows.push([
        'TODAY',
        'Total',
        '-',
        '-',
        '-',
        String(reportStats.daily.totalMoved),
        '-',
        `In: ${reportStats.daily.in} | Out: ${reportStats.daily.out} | Checks: ${reportStats.daily.audit}`,
      ]);
      rows.push([
        '7 DAYS',
        'Total',
        '-',
        '-',
        '-',
        String(reportStats.weekly.totalMoved),
        '-',
        `In: ${reportStats.weekly.in} | Out: ${reportStats.weekly.out} | Checks: ${reportStats.weekly.audit}`,
      ]);
      rows.push([
        '30 DAYS',
        'Total',
        '-',
        '-',
        '-',
        String(reportStats.monthly.totalMoved),
        '-',
        `In: ${reportStats.monthly.in} | Out: ${reportStats.monthly.out} | Checks: ${reportStats.monthly.audit}`,
      ]);

      const now = new Date();
      const activeStartTime =
        reportPeriod === 'daily'
          ? new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
          : reportPeriod === 'weekly'
            ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime()
            : new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29).getTime();

      entries
        .filter((e) => new Date(e.date).getTime() >= activeStartTime)
        .forEach((entry) => {
          rows.push([
            reportPeriod.toUpperCase(),
            entry.barcode,
            entry.name,
            entry.category || 'General',
            entry.type,
            String(entry.quantity),
            entry.location || 'NO RACK',
            new Date(entry.date).toLocaleString(),
          ]);
        });
      filename = `ChplBottle_${reportPeriod.toUpperCase()}_Report_${todayStr}.csv`;
    }

    const escapeCSV = (val: string) => {
      const clean = (val || '').replace(/"/g, '""');
      return clean.includes(',') || clean.includes('\n') || clean.includes('"')
        ? `"${clean}"`
        : clean;
    };

    const csvContent = [
      headers.map(escapeCSV).join(','),
      ...rows.map((line) => line.map(escapeCSV).join(',')),
    ].join('\n');

    const blob = new Blob(['\uFEFF' + csvContent], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(t.toastExportDone);
  };

  if (mode === 'activity') {
    return (
      <div className="space-y-4">
        {/* Summary Strip */}
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-2xl">
            <div className="text-xs font-bold text-emerald-800">{t.inLabel}</div>
            <div className="font-mono text-xl font-bold text-emerald-900 tabular-nums mt-0.5">
              {stats.in.toLocaleString()}
            </div>
          </div>
          <div className="bg-red-50 border border-red-200 p-3 rounded-2xl">
            <div className="text-xs font-bold text-red-800">{t.outLabel}</div>
            <div className="font-mono text-xl font-bold text-red-900 tabular-nums mt-0.5">
              {stats.out.toLocaleString()}
            </div>
          </div>
          <div className="bg-blue-50 border border-blue-200 p-3 rounded-2xl">
            <div className="text-xs font-bold text-blue-800">{t.auditLabel}</div>
            <div className="font-mono text-xl font-bold text-blue-900 tabular-nums mt-0.5">
              {stats.auditCount.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-natural-text flex items-center gap-2">
            <Clock className="w-4 h-4 text-natural-accent" />
            {t.recentTitle}
          </h2>
          {entries.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onEditLast}
                className="min-h-[40px] px-3 rounded-xl bg-white border border-natural-border text-xs font-bold text-natural-text flex items-center gap-1.5"
              >
                <Edit2 className="w-3.5 h-3.5" />
                {t.editLast}
              </button>
              <button
                type="button"
                onClick={() => handleExportCSV('log')}
                className="min-h-[40px] px-3 rounded-xl bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                {t.exportExcel}
              </button>
            </div>
          )}
        </div>

        {/* Search & Filter */}
        {entries.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-natural-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchLogPlaceholder}
                  className="w-full min-h-[48px] pl-10 pr-9 bg-white border border-natural-border focus:border-natural-accent rounded-2xl text-sm font-medium outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label={t.clearSearch}
                    className="min-w-[38px] min-h-[38px] absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center text-natural-muted"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowFilters((v) => !v)}
                className={cn(
                  'min-h-[48px] px-3.5 rounded-2xl border text-xs font-bold flex items-center gap-1.5 shrink-0',
                  showFilters || activeFilterCount > 0
                    ? 'bg-natural-text text-white border-natural-text'
                    : 'bg-white text-natural-text border-natural-border'
                )}
              >
                <Filter className="w-4 h-4" />
                <span>{t.filterBtn}</span>
                {activeFilterCount > 0 && (
                  <span className="font-mono">({activeFilterCount})</span>
                )}
              </button>
            </div>

            <AnimatePresence initial={false}>
              {showFilters && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="bg-white border border-natural-border rounded-2xl p-4 space-y-4">
                    <div className="space-y-2">
                      <div className="text-xs font-bold text-natural-muted">
                        {t.filterAction}
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {[
                          { id: 'All', label: t.filterEvery },
                          { id: 'IN', label: t.inLabel },
                          { id: 'OUT', label: t.outLabel },
                          { id: 'AUDIT', label: t.auditLabel },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setSelectedType(opt.id)}
                            className={cn(
                              'min-h-[42px] rounded-xl text-xs font-bold border',
                              selectedType === opt.id
                                ? 'bg-natural-accent text-white border-natural-accent'
                                : 'bg-natural-screen text-natural-text border-natural-border'
                            )}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {categories.length > 1 && (
                      <div className="space-y-2">
                        <div className="text-xs font-bold text-natural-muted">
                          {t.filterCategory}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {categories.map((cat) => (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => setSelectedCategory(cat)}
                              className={cn(
                                'min-h-[38px] px-3 rounded-xl text-xs font-bold border',
                                selectedCategory === cat
                                  ? 'bg-natural-accent text-white border-natural-accent'
                                  : 'bg-natural-screen text-natural-text border-natural-border'
                              )}
                            >
                              {cat === 'All' ? t.allGroup : cat}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-2">
                      <div className="text-xs font-bold text-natural-muted">
                        {t.filterDates}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="date"
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                          aria-label="Start date"
                          className="w-full min-h-[44px] px-3 bg-natural-screen border border-natural-border rounded-xl text-xs font-semibold outline-none"
                        />
                        <input
                          type="date"
                          value={endDate}
                          onChange={(e) => setEndDate(e.target.value)}
                          aria-label="End date"
                          className="w-full min-h-[44px] px-3 bg-natural-screen border border-natural-border rounded-xl text-xs font-semibold outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-natural-border/70">
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="min-h-[42px] px-3 text-xs font-bold text-red-700"
                      >
                        {t.clearAll}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowFilters(false)}
                        className="min-h-[42px] px-5 rounded-xl bg-natural-text text-white text-xs font-bold"
                      >
                        {t.applyClose}
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Sort Buttons */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => toggleSort('date')}
                className={cn(
                  'min-h-[44px] px-3 rounded-xl border text-xs font-bold flex items-center justify-between',
                  sortField === 'date'
                    ? 'bg-natural-text text-white border-natural-text'
                    : 'bg-white text-natural-muted border-natural-border'
                )}
              >
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4" />
                  {t.sortNewest}
                </span>
                <ArrowUpDown
                  className={cn(
                    'w-4 h-4 transition-transform',
                    sortField === 'date' && sortOrder === 'asc' && 'rotate-180'
                  )}
                />
              </button>
              <button
                type="button"
                onClick={() => toggleSort('quantity')}
                className={cn(
                  'min-h-[44px] px-3 rounded-xl border text-xs font-bold flex items-center justify-between',
                  sortField === 'quantity'
                    ? 'bg-natural-text text-white border-natural-text'
                    : 'bg-white text-natural-muted border-natural-border'
                )}
              >
                <span className="flex items-center gap-1.5">
                  <Hash className="w-4 h-4" />
                  {t.sortQty}
                </span>
                <ArrowUpDown
                  className={cn(
                    'w-4 h-4 transition-transform',
                    sortField === 'quantity' && sortOrder === 'asc' && 'rotate-180'
                  )}
                />
              </button>
            </div>
          </div>
        )}

        {/* Entries List */}
        {entries.length === 0 ? (
          <div className="bg-white border border-dashed border-natural-border rounded-3xl p-10 text-center space-y-3">
            <p className="text-base font-bold text-natural-text">
              {t.noEntriesTitle}
            </p>
            <p className="text-sm text-natural-muted">{t.noEntriesHelp}</p>
            {onGoToEntry && (
              <button
                type="button"
                onClick={onGoToEntry}
                className="min-h-[46px] px-5 rounded-xl bg-natural-accent text-white text-sm font-bold"
              >
                {t.navEntry}
              </button>
            )}
          </div>
        ) : filteredAndSortedEntries.length === 0 ? (
          <div className="bg-white border border-natural-border rounded-3xl p-8 text-center space-y-3">
            <p className="text-sm font-bold text-natural-text">
              {t.noMatchesTitle}
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="min-h-[42px] px-4 rounded-xl bg-natural-bg text-xs font-bold text-natural-text"
            >
              {t.clearAll}
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredAndSortedEntries.map((entry, idx) => {
              const rowKey = `${entry.id || entry.date}-${idx}`;
              const isExpanded = expandedId === rowKey;
              const isLatest =
                idx === 0 && sortField === 'date' && sortOrder === 'desc';

              return (
                <div
                  key={rowKey}
                  className={cn(
                    'bg-white border rounded-2xl overflow-hidden transition-colors',
                    isLatest
                      ? 'border-natural-accent ring-1 ring-natural-accent/20'
                      : 'border-natural-border'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : rowKey)}
                    className="w-full p-3.5 text-left flex items-center justify-between gap-3 active:bg-natural-screen"
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <span
                        className={cn(
                          'w-2.5 h-2.5 rounded-full mt-2 shrink-0',
                          entry.type === 'IN'
                            ? 'bg-emerald-600'
                            : entry.type === 'OUT'
                              ? 'bg-red-600'
                              : 'bg-blue-600'
                        )}
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold text-natural-text leading-snug break-words">
                            {entry.name}
                          </span>
                          {isLatest && (
                            <span className="text-[11px] font-bold text-natural-accent bg-natural-accent/10 px-1.5 py-0.5 rounded">
                              {t.latestTag}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-natural-muted">
                          <span
                            className={cn(
                              'font-bold',
                              entry.type === 'IN'
                                ? 'text-emerald-700'
                                : entry.type === 'OUT'
                                  ? 'text-red-700'
                                  : 'text-blue-700'
                            )}
                          >
                            {entry.type === 'IN'
                              ? t.inLabel
                              : entry.type === 'OUT'
                                ? t.outLabel
                                : t.auditLabel}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">
                            {new Date(entry.date).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {entry.location && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono font-bold text-natural-accent inline-flex items-center gap-0.5">
                                <MapPin className="w-3 h-3" />
                                {entry.location}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 flex items-center gap-2">
                      <div>
                        <div
                          className={cn(
                            'font-mono text-xl font-bold leading-none tabular-nums',
                            entry.type === 'IN'
                              ? 'text-emerald-700'
                              : entry.type === 'OUT'
                                ? 'text-red-700'
                                : 'text-blue-700'
                          )}
                        >
                          {entry.type === 'IN'
                            ? '+'
                            : entry.type === 'OUT'
                              ? '-'
                              : '='}
                          {entry.quantity}
                        </div>
                        <div className="text-xs text-natural-muted mt-0.5">
                          {entry.uom}
                        </div>
                      </div>
                      <ChevronDown
                        className={cn(
                          'w-4 h-4 text-natural-muted transition-transform',
                          isExpanded && 'rotate-180'
                        )}
                      />
                    </div>
                  </button>

                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden border-t border-natural-border/70 bg-natural-screen"
                      >
                        <div className="p-3.5 grid grid-cols-2 gap-3 text-xs">
                          <div>
                            <div className="text-natural-muted font-semibold">
                              {t.detailGroup}
                            </div>
                            <div className="font-bold text-natural-text mt-0.5">
                              {entry.category || 'General'}
                            </div>
                          </div>
                          <div>
                            <div className="text-natural-muted font-semibold">
                              {t.detailType}
                            </div>
                            <div className="font-bold text-natural-text mt-0.5">
                              {entry.type === 'IN'
                                ? t.typeInFull
                                : entry.type === 'OUT'
                                  ? t.typeOutFull
                                  : t.typeAuditFull}
                            </div>
                          </div>
                          <div>
                            <div className="text-natural-muted font-semibold">
                              {t.detailTime}
                            </div>
                            <div className="font-mono font-semibold text-natural-text mt-0.5">
                              {new Date(entry.date).toLocaleString()}
                            </div>
                          </div>
                          <div>
                            <div className="text-natural-muted font-semibold">
                              {t.detailPlace}
                            </div>
                            <div className="font-mono font-bold text-natural-accent mt-0.5">
                              {entry.location || t.unassigned}
                            </div>
                          </div>
                          {entry.remarks && (
                            <div className="col-span-2 bg-white border border-natural-border rounded-xl p-2.5 flex items-start gap-2">
                              <ClipboardCheck className="w-4 h-4 text-natural-muted shrink-0 mt-0.5" />
                              <div>
                                <div className="text-natural-muted font-semibold">
                                  {t.detailNote}
                                </div>
                                <div className="text-natural-text font-medium mt-0.5">
                                  {entry.remarks}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // mode === 'summary' (All Stock & Report Tab)
  const activePeriod = reportStats[reportPeriod];

  return (
    <div className="space-y-4">
      {/* Work Report Card */}
      <section className="bg-white border border-natural-border rounded-3xl p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-natural-text flex items-center gap-2">
            <Calendar className="w-4 h-4 text-natural-accent" />
            {t.reportTitle}
          </h2>
          <button
            type="button"
            onClick={() => handleExportCSV('report')}
            className="min-h-[40px] px-3 rounded-xl bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            {t.exportReport}
          </button>
        </div>

        {/* Period Switcher */}
        <div className="grid grid-cols-3 gap-1 bg-natural-bg p-1 rounded-2xl">
          {([
            { id: 'daily', label: t.today },
            { id: 'weekly', label: t.week },
            { id: 'monthly', label: t.month },
          ] as const).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setReportPeriod(p.id)}
              className={cn(
                'min-h-[42px] rounded-xl text-xs font-bold transition-colors',
                reportPeriod === p.id
                  ? 'bg-white text-natural-text shadow-sm'
                  : 'text-natural-muted'
              )}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Total Moved Card */}
        <div className="bg-natural-text text-white rounded-2xl p-4 flex items-baseline justify-between gap-3">
          <div>
            <div className="text-xs text-white/75 font-semibold">
              {t.totalMoved}
            </div>
            <div className="font-mono text-3xl font-bold tabular-nums mt-0.5">
              {activePeriod.totalMoved.toLocaleString()}
              <span className="font-sans text-sm font-normal text-white/75 ml-1.5">
                {t.unitsLabel}
              </span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-white/75 font-semibold">
              {t.checksDone}
            </div>
            <div className="font-mono text-2xl font-bold tabular-nums mt-0.5">
              {activePeriod.audit}
            </div>
          </div>
        </div>

        {/* In / Out Bar */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3">
            <div className="text-xs font-bold text-emerald-800">{t.totalIn}</div>
            <div className="font-mono text-2xl font-bold text-emerald-900 tabular-nums mt-0.5">
              +{activePeriod.in.toLocaleString()}
            </div>
          </div>
          <div className="bg-red-50 border border-red-200 rounded-2xl p-3">
            <div className="text-xs font-bold text-red-800">{t.totalOut}</div>
            <div className="font-mono text-2xl font-bold text-red-900 tabular-nums mt-0.5">
              -{activePeriod.out.toLocaleString()}
            </div>
          </div>
        </div>

        {activePeriod.totalMoved === 0 && (
          <p className="text-xs text-center text-natural-muted">
            {t.noMovePeriod}
          </p>
        )}
      </section>

      {/* Top 5 Added Chart */}
      <section className="bg-white border border-natural-border rounded-3xl p-4 space-y-3">
        <h3 className="text-sm font-extrabold text-natural-text flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-emerald-700" />
          {t.topInTitle}
        </h3>
        {topInMoving.length === 0 ? (
          <p className="text-sm text-natural-muted text-center py-6">
            {t.noInYet}
          </p>
        ) : (
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topInMoving}
                margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#E2E2D8"
                />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#66665C' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#66665C' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="quantity" fill="#047857" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Top 5 Removed Chart */}
      <section className="bg-white border border-natural-border rounded-3xl p-4 space-y-3">
        <h3 className="text-sm font-extrabold text-natural-text flex items-center gap-2">
          <TrendingDown className="w-4 h-4 text-red-700" />
          {t.topOutTitle}
        </h3>
        {topOutMoving.length === 0 ? (
          <p className="text-sm text-natural-muted text-center py-6">
            {t.noOutYet}
          </p>
        ) : (
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topOutMoving}
                margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#E2E2D8"
                />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#66665C' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#66665C' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="quantity" fill="#B91C1C" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Current Stock Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-natural-text flex items-center gap-2">
            <Layers className="w-4 h-4 text-natural-accent" />
            {t.stockTitle}
          </h2>
          {stockSummary.length > 0 && (
            <button
              type="button"
              onClick={() => handleExportCSV('balance')}
              className="min-h-[40px] px-3 rounded-xl bg-white border border-natural-border text-xs font-bold text-natural-text flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              {t.exportBalance}
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1 bg-natural-bg p-1 rounded-2xl">
          <button
            type="button"
            onClick={() => setSummaryTab('item')}
            className={cn(
              'min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5',
              summaryTab === 'item'
                ? 'bg-white text-natural-text shadow-sm'
                : 'text-natural-muted'
            )}
          >
            <Box className="w-4 h-4" />
            {t.byItem}
          </button>
          <button
            type="button"
            onClick={() => setSummaryTab('location')}
            className={cn(
              'min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5',
              summaryTab === 'location'
                ? 'bg-white text-natural-text shadow-sm'
                : 'text-natural-muted'
            )}
          >
            <MapPin className="w-4 h-4" />
            {t.byPlace}
          </button>
        </div>

        {stockSummary.length === 0 ? (
          <div className="bg-white border border-dashed border-natural-border rounded-3xl p-8 text-center">
            <p className="text-sm font-bold text-natural-muted">{t.noStockYet}</p>
          </div>
        ) : summaryTab === 'item' ? (
          <div className="space-y-2.5">
            {parsedStockData.items.map((item) => (
              <div
                key={item.barcode}
                className="bg-white border border-natural-border rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-natural-text leading-snug break-words">
                      {item.name}
                    </div>
                    <div className="text-xs font-mono text-natural-muted mt-0.5">
                      {item.barcode}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs text-natural-muted font-semibold">
                      {t.available}
                    </div>
                    <div className="font-mono text-2xl font-bold text-natural-text leading-none tabular-nums mt-0.5">
                      {item.netStock}
                    </div>
                    <div className="text-xs text-natural-muted">{item.uom}</div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-natural-border/70 text-xs">
                  <div>
                    <div className="text-natural-muted">{t.totalIn}</div>
                    <div className="font-mono font-bold text-emerald-700">
                      +{item.in}
                    </div>
                  </div>
                  <div>
                    <div className="text-natural-muted">{t.totalOut}</div>
                    <div className="font-mono font-bold text-red-700">
                      -{item.out}
                    </div>
                  </div>
                  <div>
                    <div className="text-natural-muted">{t.lastCheck}</div>
                    <div className="font-mono font-bold text-blue-700">
                      {item.lastAudit !== null ? item.lastAudit : '-'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(Object.values(item.locations) as ItemStockAllocation[]).map(
                    (loc) => (
                      <span
                        key={loc.locationName}
                        className="text-xs font-mono font-semibold bg-natural-screen border border-natural-border px-2 py-1 rounded-lg text-natural-text"
                      >
                        {loc.locationName}: {loc.net}
                      </span>
                    )
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2.5">
            {parsedStockData.locations.map((loc) => (
              <div
                key={loc.locationName}
                className="bg-white border border-natural-border rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-9 h-9 rounded-xl bg-natural-accent/10 text-natural-accent flex items-center justify-center">
                      <MapPin className="w-5 h-5" />
                    </span>
                    <div>
                      <div className="font-mono text-base font-bold text-natural-text">
                        {loc.locationName}
                      </div>
                      <div className="text-xs text-natural-muted">
                        {loc.uniqueItemsCount}{' '}
                        {loc.uniqueItemsCount === 1 ? t.itemHere : t.itemsHere}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono text-xs">
                    <div className="font-bold text-emerald-700">
                      +{loc.totalIn}
                    </div>
                    <div className="font-bold text-red-700">-{loc.totalOut}</div>
                  </div>
                </div>

                <div className="divide-y divide-natural-border/60 border-t border-natural-border/70">
                  {loc.items.map((item) => (
                    <div
                      key={item.barcode}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-natural-text truncate">
                          {item.name}
                        </div>
                        <div className="text-xs font-mono text-natural-muted">
                          {item.barcode}
                        </div>
                      </div>
                      <div className="font-mono text-base font-bold text-natural-text shrink-0">
                        {item.netStock}{' '}
                        <span className="font-sans text-xs font-normal text-natural-muted">
                          {item.uom}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
