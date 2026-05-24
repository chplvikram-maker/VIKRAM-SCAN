import { useState, useMemo } from 'react';
import { HistoryEntry } from '../types';
import { Clock, Edit2, Search, ArrowUpDown, Calendar, Hash, Filter, X, ChevronDown, Check, ClipboardCheck, Box, History, CheckCircle2, Smartphone, Monitor, MapPin, TrendingUp, TrendingDown, BarChart2, Activity, Download, Layers } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

interface CustomTooltipProps {
  active?: boolean;
  payload?: any[];
}

const CustomTooltip = ({ active, payload }: CustomTooltipProps) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-white border border-zinc-200 p-3 rounded-2xl shadow-xl text-[10px] font-bold">
        <p className="font-black text-zinc-900 uppercase leading-none mb-1">{data.fullName}</p>
        <p className="text-zinc-400 tracking-wider mb-2 text-[8px]">BARCODE: {data.barcode}</p>
        <div className="flex items-center gap-1">
          <span className="text-zinc-900 font-extrabold text-sm">{data.quantity}</span>
          <span className="text-zinc-500 uppercase text-[9px]">{data.unit || 'PCS'}</span>
        </div>
      </div>
    );
  }
  return null;
};

interface HistoryListProps {
  entries: HistoryEntry[];
  onEditLast: () => void;
}

type SortField = 'date' | 'quantity';
type SortOrder = 'asc' | 'desc';

export default function HistoryList({ entries, onEditLast }: HistoryListProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  
  // New Filter States
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedType, setSelectedType] = useState<string>('All');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [showFilters, setShowFilters] = useState(false);
  const [view, setView] = useState<'activity' | 'summary'>('activity');
  const [summaryTab, setSummaryTab] = useState<'item' | 'location'>('item');
  const [reportPeriod, setReportPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  const categories = useMemo(() => {
    const cats = new Set(entries.map(e => e.category).filter(Boolean));
    return ['All', ...Array.from(cats)].sort();
  }, [entries]);

  const filteredAndSortedEntries = useMemo(() => {
    let filtered = entries.filter(entry => {
      // Search Filter
      const matchesSearch = entry.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                           entry.barcode.toLowerCase().includes(searchQuery.toLowerCase());
      
      // Category Filter
      const matchesCategory = selectedCategory === 'All' || entry.category === selectedCategory;

      // Type Filter
      const matchesType = selectedType === 'All' || entry.type === selectedType;

      // Date Range Filter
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
      } else {
        return sortOrder === 'desc' ? b.quantity - a.quantity : a.quantity - b.quantity;
      }
    });
  }, [entries, searchQuery, sortField, sortOrder, selectedCategory, startDate, endDate]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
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
    return filteredAndSortedEntries.reduce((acc, curr) => {
      if (curr.type === 'OUT') {
        acc.out += curr.quantity;
      } else if (curr.type === 'IN') {
        acc.in += curr.quantity;
      } else if (curr.type === 'AUDIT') {
        acc.auditCount++;
      }
      return acc;
    }, { in: 0, out: 0, auditCount: 0 });
  }, [filteredAndSortedEntries]);

  const reportStats = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime(); // last 7 days including today
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29).getTime(); // last 30 days including today

    let todayIn = 0;
    let todayOut = 0;
    let todayAudit = 0;

    let weekIn = 0;
    let weekOut = 0;
    let weekAudit = 0;

    let monthIn = 0;
    let monthOut = 0;
    let monthAudit = 0;

    entries.forEach(entry => {
      const entryTime = new Date(entry.date).getTime();
      const qty = entry.quantity;

      if (entryTime >= startOfToday) {
        if (entry.type === 'IN') {
          todayIn += qty;
        } else if (entry.type === 'OUT') {
          todayOut += qty;
        } else if (entry.type === 'AUDIT') {
          todayAudit++;
        }
      }

      if (entryTime >= startOfWeek) {
        if (entry.type === 'IN') {
          weekIn += qty;
        } else if (entry.type === 'OUT') {
          weekOut += qty;
        } else if (entry.type === 'AUDIT') {
          weekAudit++;
        }
      }

      if (entryTime >= startOfMonth) {
        if (entry.type === 'IN') {
          monthIn += qty;
        } else if (entry.type === 'OUT') {
          monthOut += qty;
        } else if (entry.type === 'AUDIT') {
          monthAudit++;
        }
      }
    });

    return {
      daily: {
        in: todayIn,
        out: todayOut,
        totalMoved: todayIn + todayOut,
        audit: todayAudit,
        label: "Today's Activity Summary",
        periodLabel: "Today"
      },
      weekly: {
        in: weekIn,
        out: weekOut,
        totalMoved: weekIn + weekOut,
        audit: weekAudit,
        label: "Weekly Logistics (Last 7 Days)",
        periodLabel: "7 Days"
      },
      monthly: {
        in: monthIn,
        out: monthOut,
        totalMoved: monthIn + monthOut,
        audit: monthAudit,
        label: "Monthly Analytics (Last 30 Days)",
        periodLabel: "30 Days"
      }
    };
  }, [entries]);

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

  const parsedStockData = useMemo(() => {
    const itemSummary: Record<string, ItemStockSummary> = {};
    const locSummary: Record<string, LocationStockSummary> = {};

    entries.forEach(entry => {
      const barcode = entry.barcode;
      const itemName = entry.name;
      const category = entry.category || 'General';
      const uom = entry.uom || 'PCS';
      const loc = (entry.location || 'UNASSIGNED ZONE').toUpperCase().trim();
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
          locations: {}
        };
      }
      
      const item = itemSummary[barcode];

      if (!item.locations[loc]) {
        item.locations[loc] = {
          locationName: loc,
          in: 0,
          out: 0,
          lastAudit: null,
          net: 0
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
          uniqueItemsCount: 0
        };
      }
    });

    Object.values(itemSummary).forEach(item => {
      const netOverall = (item.lastAudit !== null) 
        ? item.lastAudit 
        : (item.in - item.out);
      item.netStock = netOverall;

      Object.values(item.locations).forEach(itemLoc => {
        const netLoc = (itemLoc.lastAudit !== null)
          ? itemLoc.lastAudit
          : (itemLoc.in - itemLoc.out);
        itemLoc.net = netLoc;
      });
    });

    Object.values(itemSummary).forEach(item => {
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
            netStock: itemLoc.net
          });
          loc.totalIn += itemLoc.in;
          loc.totalOut += itemLoc.out;
        }
      });
    });

    Object.values(locSummary).forEach(loc => {
      loc.uniqueItemsCount = loc.items.length;
    });

    return {
      items: Object.values(itemSummary),
      locations: Object.values(locSummary)
    };
  }, [entries]);

  const stockSummary = parsedStockData.items;

  const handleExportCSV = (exportType: 'log' | 'balance' | 'report') => {
    let headers: string[] = [];
    let rows: string[][] = [];
    let filename = '';

    if (exportType === 'log') {
      headers = [
        'ID',
        'Date & Time',
        'Barcode',
        'Item Name',
        'Category',
        'Type (IN / OUT / AUDIT)',
        'Quantity',
        'Unit (UOM)',
        'Location Zone',
        'Remarks/Notes',
        'Device/Platform'
      ];
      rows = entries.map(entry => [
        entry.id,
        new Date(entry.date).toLocaleString(),
        entry.barcode,
        entry.name,
        entry.category || 'General',
        entry.type,
        entry.quantity.toString(),
        entry.uom || 'PCS',
        entry.location || 'UNASSIGNED',
        entry.remarks || '',
        entry.deviceInfo || 'Unknown'
      ]);
      filename = `ChplBottle_Log_Export_${new Date().toISOString().split('T')[0]}.csv`;
    } else if (exportType === 'balance') {
      headers = [
        'Barcode',
        'Item Name',
        'Category',
        'Location Zone',
        'Inbound Volume',
        'Outbound Volume',
        'Last Audit Level',
        'Current Net Stock',
        'Unit'
      ];
      parsedStockData.items.forEach(item => {
        const hasLocations = Object.keys(item.locations).length > 0;
        if (!hasLocations) {
          rows.push([
            item.barcode,
            item.name,
            item.category,
            'UNASSIGNED',
            item.in.toString(),
            item.out.toString(),
            item.lastAudit !== null ? item.lastAudit.toString() : '—',
            item.netStock.toString(),
            item.uom
          ]);
        } else {
          (Object.values(item.locations) as ItemStockAllocation[]).forEach(loc => {
            rows.push([
              item.barcode,
              item.name,
              item.category,
              loc.locationName,
              loc.in.toString(),
              loc.out.toString(),
              loc.lastAudit !== null ? loc.lastAudit.toString() : '—',
              loc.net.toString(),
              item.uom
            ]);
          });
        }
      });
      filename = `ChplBottle_Inventory_Balance_${new Date().toISOString().split('T')[0]}.csv`;
    } else if (exportType === 'report') {
      headers = [
        'Report Section / Type',
        'Details Code / Barcode',
        'Item Name',
        'Category',
        'Movement Type',
        'Quantity Metric',
        'Location / Placement',
        'Date & Time / Details Summary'
      ];

      // Add high level period summaries
      rows.push(['--- EXECUTIVE SUMMARY STATISTICS ---', '', '', '', '', '', '', '']);
      rows.push([
        'DAILY REPORT (TODAY)',
        'Total Outflow & Inflow',
        '-',
        '-',
        '-',
        reportStats.daily.totalMoved.toString(),
        '-',
        `Recv (In): ${reportStats.daily.in} | Sent (Out): ${reportStats.daily.out} | Audits: ${reportStats.daily.audit}`
      ]);
      rows.push([
        'WEEKLY REPORT (7 DAYS)',
        'Total Outflow & Inflow',
        '-',
        '-',
        '-',
        reportStats.weekly.totalMoved.toString(),
        '-',
        `Recv (In): ${reportStats.weekly.in} | Sent (Out): ${reportStats.weekly.out} | Audits: ${reportStats.weekly.audit}`
      ]);
      rows.push([
        'MONTHLY REPORT (30 DAYS)',
        'Total Outflow & Inflow',
        '-',
        '-',
        '-',
        reportStats.monthly.totalMoved.toString(),
        '-',
        `Recv (In): ${reportStats.monthly.in} | Sent (Out): ${reportStats.monthly.out} | Audits: ${reportStats.monthly.audit}`
      ]);

      rows.push(['', '', '', '', '', '', '', '']);
      rows.push([`--- MOVEMENT TRANSACTION DETAILS FOR THE ACTIVE ${reportPeriod.toUpperCase()} REPORT ---`, '', '', '', '', '', '', '']);

      const now = new Date();
      const activeStartTime = reportPeriod === 'daily'
        ? new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
        : reportPeriod === 'weekly'
          ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime()
          : new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29).getTime();

      const activeEntries = entries.filter(e => new Date(e.date).getTime() >= activeStartTime);

      if (activeEntries.length === 0) {
        rows.push([`NO MOVEMENTS RECORDED FOR ${reportPeriod.toUpperCase()}`, '', '', '', '', '', '', '']);
      } else {
        activeEntries.forEach(entry => {
          rows.push([
            `${reportPeriod.toUpperCase()} LOG`,
            entry.barcode,
            entry.name,
            entry.category || 'General',
            entry.type,
            entry.quantity.toString(),
            entry.location || 'UNASSIGNED',
            new Date(entry.date).toLocaleString()
          ]);
        });
      }

      filename = `ChplBottle_${reportPeriod.toUpperCase()}_Report_${now.toISOString().split('T')[0]}.csv`;
    }

    const escapeCSV = (val: string) => {
      const clean = (val || '').replace(/"/g, '""');
      return clean.includes(',') || clean.includes('\n') || clean.includes('"') ? `"${clean}"` : clean;
    };

    const csvContent = [
      headers.map(escapeCSV).join(','),
      ...rows.map(line => line.map(escapeCSV).join(','))
    ].join('\n');

    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', filename);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const topInMoving = useMemo(() => {
    return [...stockSummary]
      .filter(item => item.in > 0)
      .sort((a, b) => b.in - a.in)
      .slice(0, 5)
      .map(item => ({
        name: item.name.length > 14 ? item.name.substring(0, 12) + '..' : item.name,
        fullName: item.name,
        quantity: item.in,
        barcode: item.barcode,
        unit: item.uom
      }));
  }, [stockSummary]);

  const topOutMoving = useMemo(() => {
    return [...stockSummary]
      .filter(item => item.out > 0)
      .sort((a, b) => b.out - a.out)
      .slice(0, 5)
      .map(item => ({
        name: item.name.length > 14 ? item.name.substring(0, 12) + '..' : item.name,
        fullName: item.name,
        quantity: item.out,
        barcode: item.barcode,
        unit: item.uom
      }));
  }, [stockSummary]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (selectedCategory !== 'All') count++;
    if (selectedType !== 'All') count++;
    if (startDate) count++;
    if (endDate) count++;
    if (searchQuery) count++;
    return count;
  }, [selectedCategory, startDate, endDate, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Stock Activity Summary */}
      <div className="grid grid-cols-3 gap-2 px-1">
        <div className="bg-emerald-50 border border-emerald-100 p-3 rounded-2xl shadow-sm">
          <div className="flex items-center gap-1.5 mb-1">
            <div className="w-1 h-1 bg-emerald-500 rounded-full animate-pulse" />
            <span className="text-[8px] font-black text-emerald-700 uppercase tracking-widest">Put (IN)</span>
          </div>
          <div className="text-xl font-black text-emerald-700 flex items-baseline gap-1">
            {stats.in.toLocaleString()}
            <span className="text-[9px] opacity-70">{stats.in === 1 ? 'unit' : 'units'}</span>
          </div>
        </div>
        <div className="bg-red-50 border border-red-100 p-3 rounded-2xl shadow-sm">
          <div className="flex items-center gap-1.5 mb-1">
            <div className="w-1 h-1 bg-red-500 rounded-full animate-pulse" />
            <span className="text-[8px] font-black text-red-700 uppercase tracking-widest">Take (OUT)</span>
          </div>
          <div className="text-xl font-black text-red-700 flex items-baseline gap-1">
            {stats.out.toLocaleString()}
            <span className="text-[9px] opacity-70">{stats.out === 1 ? 'unit' : 'units'}</span>
          </div>
        </div>
        <div className="bg-blue-50 border border-blue-100 p-3 rounded-2xl shadow-sm">
          <div className="flex items-center gap-1.5 mb-1">
            <div className="w-1 h-1 bg-blue-500 rounded-full animate-pulse" />
            <span className="text-[8px] font-black text-blue-700 uppercase tracking-widest">Audits</span>
          </div>
          <div className="text-xl font-black text-blue-700 flex items-baseline gap-1">
            {stats.auditCount.toLocaleString()}
            <span className="text-[9px] opacity-70">logs</span>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {/* View Switcher */}
        <div className="flex bg-natural-bg p-1 rounded-2xl border border-natural-border/50 shadow-inner">
          <button 
            onClick={() => setView('activity')}
            className={cn(
              "flex-1 py-3 rounded-xl font-black text-[9px] uppercase tracking-[0.2em] transition-all",
              view === 'activity' ? "bg-white text-natural-accent shadow-sm" : "text-natural-muted hover:text-natural-text"
            )}
          >
            Transaction Log
          </button>
          <button 
            onClick={() => setView('summary')}
            className={cn(
              "flex-1 py-3 rounded-xl font-black text-[9px] uppercase tracking-[0.2em] transition-all",
              view === 'summary' ? "bg-white text-natural-accent shadow-sm" : "text-natural-muted hover:text-natural-text"
            )}
          >
            Stock Balance
          </button>
        </div>

        {view === 'activity' ? (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-2">
              <h3 className="text-[10px] font-black text-natural-muted uppercase tracking-[0.2em] flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Recent Records
              </h3>
              {entries.length > 0 && (
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button 
                    onClick={onEditLast}
                    className="flex-1 sm:flex-initial text-[10px] font-black text-natural-accent hover:text-natural-text flex items-center justify-center gap-1 bg-white px-3 py-2 rounded-xl transition-colors border border-natural-border shadow-sm uppercase tracking-widest"
                  >
                    <Edit2 className="w-3" />
                    Edit Last
                  </button>
                  <button
                    onClick={() => handleExportCSV('log')}
                    className="flex-1 sm:flex-initial text-[10px] font-black text-emerald-700 hover:text-emerald-800 flex items-center justify-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 px-3 py-2 rounded-xl transition-colors border border-emerald-100 shadow-sm uppercase tracking-widest"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
                    Export Excel
                  </button>
                </div>
              )}
            </div>

        {entries.length > 0 && (
          <div className="space-y-3">
            <div className="flex gap-2 px-1">
              <div className="relative group flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-natural-muted group-focus-within:text-natural-accent transition-colors" />
                <input 
                  type="text"
                  placeholder={
                    entries.length > 0
                      ? `LAST ENTRY: ${entries[0].name.toUpperCase()} (${entries[0].type} ${entries[0].quantity} ${entries[0].uom || 'PCS'})`
                      : "SEARCH ENTRIES..."
                  }
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-3.5 bg-white/50 rounded-xl border border-natural-border focus:border-natural-accent outline-none transition-all text-natural-text font-bold text-xs tracking-widest uppercase truncate"
                />
              </div>
              <button 
                onClick={() => setShowFilters(!showFilters)}
                className={cn(
                  "p-3.5 rounded-xl border transition-all relative min-w-[48px] flex items-center justify-center",
                  showFilters || activeFilterCount > 0
                    ? "bg-natural-text text-white border-natural-text" 
                    : "bg-white text-natural-muted border-natural-border hover:bg-natural-bg"
                )}
              >
                <Filter className="w-3.5 h-3.5" />
                {activeFilterCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-natural-accent text-white text-[8px] font-black rounded-full flex items-center justify-center border-2 border-natural-bg animate-in zoom-in">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>

            <AnimatePresence>
              {showFilters && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden bg-white/30 rounded-2xl border border-natural-border/50 mx-1"
                >
                  <div className="p-4 space-y-4">
                    {/* Category Filter */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between px-1">
                        <label className="text-[10px] font-black text-natural-muted uppercase tracking-[0.2em]">By Category</label>
                        {selectedCategory !== 'All' && (
                          <button 
                            onClick={() => setSelectedCategory('All')}
                            className="text-[10px] font-black text-natural-accent uppercase tracking-widest px-2 py-1 hover:bg-natural-accent/5 rounded-md transition-colors"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {categories.map(cat => (
                          <button
                            key={cat}
                            onClick={() => setSelectedCategory(cat)}
                            className={cn(
                              "px-4 py-2.5 rounded-xl text-[11px] font-bold uppercase tracking-wider transition-all min-h-[40px] flex items-center justify-center",
                              selectedCategory === cat 
                                ? "bg-natural-accent text-white shadow-md shadow-natural-accent/20" 
                                : "bg-white/70 text-natural-muted border border-natural-border hover:bg-white"
                            )}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Date Range Filter */}
                    <div className="space-y-3">
                       <label className="text-[10px] font-black text-natural-muted uppercase tracking-[0.2em] ml-1">By Transaction Type</label>
                       <div className="flex gap-2">
                         {['All', 'IN', 'OUT'].map(t => (
                           <button
                             key={t}
                             onClick={() => setSelectedType(t)}
                             className={cn(
                               "flex-1 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border",
                               selectedType === t 
                                 ? "bg-natural-text text-white border-natural-text" 
                                 : "bg-white/70 text-natural-muted border-natural-border hover:bg-white"
                             )}
                           >
                             {t === 'All' ? 'Every' : t === 'IN' ? 'Put' : 'Take'}
                           </button>
                         ))}
                       </div>
                    </div>

                    {/* Date Range Filter */}
                    <div className="space-y-3">
                       <label className="text-[10px] font-black text-natural-muted uppercase tracking-[0.2em] ml-1">By Date Range</label>
                       <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                         <div className="relative">
                            <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-natural-muted pointer-events-none" />
                            <input 
                              type="date"
                              value={startDate}
                              aria-label="Start Date"
                              onChange={(e) => setStartDate(e.target.value)}
                              className="w-full pl-10 pr-4 py-3 bg-white/50 border border-natural-border rounded-xl text-xs font-bold uppercase outline-none focus:border-natural-accent transition-all min-h-[48px]"
                            />
                         </div>
                         <div className="relative">
                            <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-natural-muted pointer-events-none" />
                            <input 
                              type="date"
                              value={endDate}
                              aria-label="End Date"
                              onChange={(e) => setEndDate(e.target.value)}
                              className="w-full pl-10 pr-4 py-3 bg-white/50 border border-natural-border rounded-xl text-xs font-bold uppercase outline-none focus:border-natural-accent transition-all min-h-[48px]"
                            />
                         </div>
                       </div>
                    </div>

                    <div className="pt-4 flex items-center justify-between gap-4 border-t border-natural-border/30">
                       <button 
                         onClick={resetFilters}
                         className="text-[10px] font-black text-red-500 uppercase tracking-widest hover:underline flex items-center gap-2 p-2"
                       >
                         <X className="w-3.5 h-3.5" />
                         Clear All
                       </button>
                       <button 
                         onClick={() => setShowFilters(false)}
                         className="px-6 py-3 bg-natural-text text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-black/10 active:scale-95 transition-transform"
                       >
                         Apply & Close
                       </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex flex-col gap-3 px-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black text-natural-muted uppercase tracking-[0.2em] ml-1">Order By</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => toggleSort('date')}
                  className={cn(
                    "flex flex-items items-center justify-between gap-2 py-3.5 px-4 rounded-xl border text-[10px] font-black uppercase tracking-widest transition-all shadow-sm min-h-[48px]",
                    sortField === 'date' 
                      ? "bg-natural-text text-white border-natural-text shadow-md shadow-black/10" 
                      : "bg-white text-natural-muted border-natural-border hover:bg-natural-bg"
                  )}
                >
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Date</span>
                  </div>
                  {sortField === 'date' ? (
                    sortOrder === 'desc' ? <ArrowUpDown className="w-3.5 h-3.5 rotate-180" /> : <ArrowUpDown className="w-3.5 h-3.5" />
                  ) : <ArrowUpDown className="w-3.5 h-3.5 opacity-20" />}
                </button>
                <button
                  onClick={() => toggleSort('quantity')}
                  className={cn(
                    "flex items-center justify-between gap-2 py-3.5 px-4 rounded-xl border text-[10px] font-black uppercase tracking-widest transition-all shadow-sm min-h-[48px]",
                    sortField === 'quantity' 
                      ? "bg-natural-text text-white border-natural-text shadow-md shadow-black/10" 
                      : "bg-white text-natural-muted border-natural-border hover:bg-natural-bg"
                  )}
                >
                  <div className="flex items-center gap-2">
                    <Hash className="w-3.5 h-3.5" />
                    <span>Quantity</span>
                  </div>
                  {sortField === 'quantity' ? (
                    sortOrder === 'desc' ? <ArrowUpDown className="w-3.5 h-3.5 rotate-180" /> : <ArrowUpDown className="w-3.5 h-3.5" />
                  ) : <ArrowUpDown className="w-3.5 h-3.5 opacity-20" />}
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-3">
          {entries.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-[32px] border-2 border-dashed border-natural-border">
            <p className="text-sm font-bold text-natural-muted uppercase tracking-widest">No entries logged</p>
            <p className="text-[10px] text-natural-muted/60 mt-1 uppercase tracking-widest font-black">Scan to begin session</p>
          </div>
        ) : filteredAndSortedEntries.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-[32px] border border-natural-border">
            <p className="text-[10px] font-black text-natural-muted uppercase tracking-widest">No matches found</p>
          </div>
        ) : (
          filteredAndSortedEntries.map((entry, idx) => {
            const isExpanded = expandedId === entry.date + idx;
            return (
              <motion.div
                key={entry.date + idx}
                layout
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.05 }}
                onClick={() => setExpandedId(isExpanded ? null : entry.date + idx)}
                className={cn(
                  "group relative flex flex-col p-4 rounded-2xl border transition-all shadow-sm cursor-pointer",
                  (idx === 0 && sortField === 'date' && sortOrder === 'desc')
                    ? "bg-natural-screen border-natural-accent/30 ring-1 ring-natural-accent/5 shadow-md" 
                    : "bg-white border-natural-border",
                  isExpanded && "ring-2 ring-natural-accent ring-offset-2"
                )}
              >
                {(idx === 0 && sortField === 'date' && sortOrder === 'desc') && (
                  <div className="absolute -top-2 left-6 px-2 py-0.5 bg-natural-accent text-white text-[8px] font-black uppercase tracking-widest rounded-full shadow-sm z-10">
                    Latest Action
                  </div>
                )}
                
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <div className={cn(
                      "w-2.5 h-2.5 rounded-full shrink-0 shadow-sm transition-opacity",
                      entry.type === 'IN' ? "bg-emerald-500" :
                      entry.type === 'OUT' ? "bg-red-500" :
                      "bg-blue-500",
                      (idx === 0 && sortField === 'date' && sortOrder === 'desc') && "animate-pulse"
                    )} />
                    <div className="min-w-0">
                      <div className={cn(
                        "font-bold truncate tracking-tight transition-colors flex items-center gap-2",
                        (idx === 0 && sortField === 'date' && sortOrder === 'desc') ? "text-natural-accent" : "text-natural-text"
                      )}>
                        {entry.name}
                        <span className={cn(
                          "px-1.5 py-0.5 rounded-md text-[8px] font-black uppercase tracking-widest leading-none",
                          entry.type === 'IN' 
                            ? "bg-emerald-100 text-emerald-700 border border-emerald-200" 
                            : entry.type === 'OUT'
                            ? "bg-red-100 text-red-700 border border-red-200"
                            : "bg-blue-100 text-blue-700 border border-blue-200"
                        )}>
                          {entry.type === 'AUDIT' ? 'AUDIT' : entry.type || 'IN'}
                        </span>
                      </div>
                      <div className="text-[11px] text-natural-muted flex items-center flex-wrap gap-2 mt-0.5 font-black uppercase tracking-wider">
                        <span>{entry.barcode}</span>
                        <span className="text-natural-border">•</span>
                        <span>{new Date(entry.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        {entry.location && (
                          <>
                            <span className="text-natural-border">•</span>
                            <span className="inline-flex items-center gap-1 text-natural-accent font-black">
                              <MapPin className="w-2.5 h-2.5" />
                              {entry.location}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right ml-4">
                    <div className={cn(
                      "text-xl font-black leading-none tabular-nums tracking-tighter",
                      entry.type === 'IN' ? "text-emerald-600" :
                      entry.type === 'OUT' ? "text-red-500" :
                      "text-blue-600"
                    )}>
                      {entry.type === 'IN' ? '+' : entry.type === 'OUT' ? '-' : ''}{entry.quantity}
                    </div>
                    <div className="text-[10px] font-black text-natural-muted uppercase tracking-widest mt-0.5">{entry.uom}</div>
                  </div>
                </div>

                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-4 pt-4 border-t border-natural-border/50 grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <span className="text-[10px] font-black text-natural-muted uppercase tracking-widest">Category</span>
                          <p className="text-[11px] font-bold text-natural-text uppercase leading-tight">
                            {entry.category || 'NO CATEGORY'}
                          </p>
                        </div>
                        <div className="space-y-1">
                          <span className="text-[10px] font-black text-natural-muted uppercase tracking-widest">Entry Type</span>
                          <p className="text-[11px] font-bold text-natural-text uppercase leading-tight">
                            {entry.type === 'IN' ? 'Stock Added' : entry.type === 'OUT' ? 'Stock Removed' : 'Manual Audit'}
                          </p>
                        </div>
                        <div className="space-y-1">
                          <span className="text-[10px] font-black text-natural-muted uppercase tracking-widest">Unit of Measure</span>
                          <p className="text-[11px] font-bold text-natural-text uppercase leading-tight">
                            {entry.uom}
                          </p>
                        </div>
                        <div className="space-y-1">
                          <span className="text-[10px] font-black text-natural-muted uppercase tracking-widest">Log Time</span>
                          <p className="text-[11px] font-bold text-natural-text uppercase leading-tight">
                            {new Date(entry.date).toLocaleString()}
                          </p>
                        </div>
                        {entry.location && (
                          <div className="space-y-1">
                            <span className="text-[10px] font-black text-natural-muted uppercase tracking-widest">Location</span>
                            <p className="text-[11px] font-bold text-natural-accent uppercase leading-tight flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5" />
                              {entry.location}
                            </p>
                          </div>
                        )}
                        {entry.remarks && (
                          <div className="col-span-2 space-y-1 bg-natural-bg/50 p-3 rounded-xl border border-natural-border/30">
                            <span className="text-[10px] font-black text-natural-muted uppercase tracking-widest flex items-center gap-2">
                              <ClipboardCheck className="w-3.5 h-3.5" />
                              Operator Remarks
                            </span>
                            <p className="text-[11px] font-medium text-natural-text leading-relaxed italic">
                              "{entry.remarks}"
                            </p>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })
        )}
        </div>
      </>
    ) : (
          <div className="space-y-5">
            {/* IN DAILY WEEKLY MONTHLY REPORT FEATURE & TODAY SUMMARY CARD */}
            <div className="bg-white p-5 rounded-3xl border border-natural-border shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-zinc-100 pb-3">
                <div className="space-y-1">
                  <h3 className="text-xs font-black text-natural-text uppercase tracking-[0.2em] flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-natural-accent" />
                    Activity Reports
                  </h3>
                  <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                    Analyze periodic throughput & audit activity
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
                  {/* Period Switcher Toggles */}
                  <div className="flex bg-zinc-100 p-1 rounded-xl border border-zinc-200/50 font-bold shadow-inner self-start sm:self-auto w-full sm:w-auto">
                    {(['daily', 'weekly', 'monthly'] as const).map((period) => (
                      <button
                        key={period}
                        onClick={() => setReportPeriod(period)}
                        className={cn(
                          "flex-1 sm:flex-initial px-3 py-1.5 text-[9px] font-black uppercase tracking-wider rounded-lg transition-all",
                          reportPeriod === period
                            ? "bg-white text-natural-accent shadow-sm"
                            : "text-zinc-500 hover:text-zinc-800"
                        )}
                      >
                        {period === 'daily' ? 'Today' : period === 'weekly' ? 'Weekly' : 'Monthly'}
                      </button>
                    ))}
                  </div>

                  {/* Excel Export Button for Report */}
                  <button
                    onClick={() => handleExportCSV('report')}
                    className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white py-1.5 px-3.5 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all shadow-md w-full sm:w-auto"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export Report (Excel)
                  </button>
                </div>
              </div>

              {/* Today's KPI Metric Banner */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                {/* Total Items Moved Card - Emphasized */}
                <div className="col-span-1 sm:col-span-2 bg-gradient-to-br from-zinc-900 to-zinc-800 text-white rounded-2xl p-5 border border-zinc-800 shadow-md relative overflow-hidden flex flex-col justify-between min-h-[120px]">
                  <div className="absolute right-[-15px] bottom-[-15px] text-zinc-700 opacity-20 pointer-events-none">
                    <Activity className="w-32 h-32" />
                  </div>
                  <div>
                    <span className="text-[8px] font-black bg-white/10 text-white border border-white/10 rounded px-2 py-0.5 uppercase tracking-widest inline-block mb-1.5">
                      {reportPeriod === 'daily' ? 'Today' : reportPeriod === 'weekly' ? 'Last 7 Days' : 'Last 30 Days'} Vol
                    </span>
                    <h4 className="text-[10px] font-black text-zinc-400 uppercase tracking-widest leading-none">
                      Total Items Moved
                    </h4>
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-4xl font-black tracking-tighter tabular-nums text-white">
                      {reportStats[reportPeriod].totalMoved}
                    </span>
                    <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">
                      Units Moved
                    </span>
                  </div>
                </div>

                {/* Sub-counts grids */}
                <div className="bg-emerald-50/40 border border-emerald-100/40 rounded-2xl p-4 flex flex-col justify-between">
                  <div>
                    <span className="text-[9px] font-black text-emerald-700/60 uppercase tracking-widest leading-none flex items-center gap-1.5 mb-2">
                      <TrendingUp className="w-3 h-3 text-emerald-600" />
                      Inbound Volume
                    </span>
                    <p className="text-[8px] font-bold text-zinc-400 uppercase tracking-wider leading-none">
                      Total stock put-in
                    </p>
                  </div>
                  <div className="mt-3">
                    <span className="text-2xl font-black text-emerald-600 tabular-nums">
                      +{reportStats[reportPeriod].in}
                    </span>
                  </div>
                </div>

                <div className="bg-red-50/40 border border-red-100/40 rounded-2xl p-4 flex flex-col justify-between">
                  <div>
                    <span className="text-[9px] font-black text-red-700/60 uppercase tracking-widest leading-none flex items-center gap-1.5 mb-2">
                      <TrendingDown className="w-3 h-3 text-red-600" />
                      Outbound Volume
                    </span>
                    <p className="text-[8px] font-bold text-zinc-400 uppercase tracking-wider leading-none">
                      Total stock taken-out
                    </p>
                  </div>
                  <div className="mt-3">
                    <span className="text-2xl font-black text-red-500 tabular-nums">
                      -{reportStats[reportPeriod].out}
                    </span>
                  </div>
                </div>
              </div>

              {/* Progress Bar showing throughput distribution */}
              {reportStats[reportPeriod].totalMoved > 0 ? (
                <div className="bg-zinc-50 border border-zinc-200/30 rounded-2xl p-3.5 space-y-2">
                  <div className="flex justify-between items-center text-[8px] font-extrabold text-zinc-500 uppercase tracking-wider">
                    <span>Inbound Focus ({Math.round((reportStats[reportPeriod].in / reportStats[reportPeriod].totalMoved) * 100)}%)</span>
                    <span>Outbound Focus ({Math.round((reportStats[reportPeriod].out / reportStats[reportPeriod].totalMoved) * 100)}%)</span>
                  </div>
                  <div className="w-full h-2.5 bg-zinc-200 rounded-full overflow-hidden flex">
                    <div 
                      className="bg-emerald-500 h-full transition-all duration-500" 
                      style={{ width: `${(reportStats[reportPeriod].in / reportStats[reportPeriod].totalMoved) * 100}%` }}
                    />
                    <div 
                      className="bg-red-500 h-full transition-all duration-500" 
                      style={{ width: `${(reportStats[reportPeriod].out / reportStats[reportPeriod].totalMoved) * 100}%` }}
                    />
                  </div>
                  <div className="flex justify-between items-center text-[8px] font-bold uppercase tracking-wider pt-1 text-zinc-400">
                    <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500 block" /> Put-in</span>
                    <span>Audit logs: {reportStats[reportPeriod].audit}</span>
                    <span className="flex items-center gap-1">Take-out <span className="w-1.5 h-1.5 rounded-full bg-red-500 block" /></span>
                  </div>
                </div>
              ) : (
                <div className="text-center py-3 bg-zinc-50 border border-zinc-200/30 rounded-2xl">
                  <span className="text-[9px] font-black text-zinc-400 uppercase tracking-widest">
                    No items moved during {reportPeriod === 'daily' ? 'today' : reportPeriod === 'weekly' ? 'this week' : 'this month'}
                  </span>
                </div>
              )}
            </div>

            {/* Visual Movement Analytics Dashboard */}
            {stockSummary.length > 0 && (
              <div className="space-y-4 p-4 sm:p-5 bg-gradient-to-br from-zinc-50 to-zinc-100/30 rounded-3xl border border-zinc-200/50 shadow-sm animate-in fade-in duration-300">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-zinc-200/50 pb-3">
                  <div>
                    <h3 className="text-xs font-black text-natural-text uppercase tracking-[0.2em] flex items-center gap-2 leading-none">
                      <BarChart2 className="w-4 h-4 text-natural-accent" />
                      Flow Logistics Dashboard
                    </h3>
                    <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider mt-1.5">
                      Visualizing highest volume item velocities for bottleneck analysis
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 text-[8px] font-black uppercase tracking-wider rounded-lg border border-emerald-100">
                      <TrendingUp className="w-2.5 h-2.5 animate-bounce" />
                      Inbound Active
                    </span>
                    <span className="flex items-center gap-1 px-2.5 py-1 bg-red-50 text-red-700 text-[8px] font-black uppercase tracking-wider rounded-lg border border-red-100">
                      <TrendingDown className="w-2.5 h-2.5" />
                      Outbound Active
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Top 5 IN Movement Chart */}
                  <div className="bg-white p-4 rounded-2xl border border-zinc-100 shadow-sm flex flex-col justify-between">
                    <div className="mb-3">
                      <span className="text-[9px] font-black text-emerald-600 uppercase tracking-widest flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Top 5 Highest Put-In Volume
                      </span>
                    </div>

                    {topInMoving.length === 0 ? (
                      <div className="flex flex-col items-center justify-center p-8 bg-zinc-50 border border-zinc-100 rounded-xl min-h-[220px]">
                        <Activity className="w-8 h-8 text-zinc-200 mb-2" />
                        <p className="text-[9px] font-black text-zinc-400 uppercase tracking-widest text-center">
                          No inbound transactions registered yet
                        </p>
                      </div>
                    ) : (
                      <div className="w-full h-[220px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={topInMoving} margin={{ top: 10, right: 10, left: -25, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" vertical={false} />
                            <XAxis
                              dataKey="name"
                              tick={{ fill: '#71717a', fontSize: 8, fontWeight: 'bold' }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <YAxis
                              tick={{ fill: '#71717a', fontSize: 8, fontWeight: 'bold' }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <Tooltip content={<CustomTooltip />} cursor={{ fill: '#f4f4f5', opacity: 0.5 }} />
                            <Bar dataKey="quantity" fill="#10b981" radius={[4, 4, 0, 0]} barSize={24}>
                              {topInMoving.map((_entry, index) => (
                                <Cell key={`cell-in-${index}`} fill="url(#inGradient)" />
                              ))}
                            </Bar>
                            <defs>
                              <linearGradient id="inGradient" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#10b981" stopOpacity={0.85}/>
                                <stop offset="95%" stopColor="#059669" stopOpacity={0.95}/>
                              </linearGradient>
                            </defs>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </div>

                  {/* Top 5 OUT Movement Chart */}
                  <div className="bg-white p-4 rounded-2xl border border-zinc-100 shadow-sm flex flex-col justify-between">
                    <div className="mb-3">
                      <span className="text-[9px] font-black text-red-600 uppercase tracking-widest flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                        Top 5 Highest Take-Out Volume
                      </span>
                    </div>

                    {topOutMoving.length === 0 ? (
                      <div className="flex flex-col items-center justify-center p-8 bg-zinc-50 border border-zinc-100 rounded-xl min-h-[220px]">
                        <Activity className="w-8 h-8 text-zinc-200 mb-2" />
                        <p className="text-[9px] font-black text-zinc-400 uppercase tracking-widest text-center">
                          No outbound transactions registered yet
                        </p>
                      </div>
                    ) : (
                      <div className="w-full h-[220px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={topOutMoving} margin={{ top: 10, right: 10, left: -25, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" vertical={false} />
                            <XAxis
                              dataKey="name"
                              tick={{ fill: '#71717a', fontSize: 8, fontWeight: 'bold' }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <YAxis
                              tick={{ fill: '#71717a', fontSize: 8, fontWeight: 'bold' }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <Tooltip content={<CustomTooltip />} cursor={{ fill: '#f4f4f5', opacity: 0.5 }} />
                            <Bar dataKey="quantity" fill="#ef4444" radius={[4, 4, 0, 0]} barSize={24}>
                              {topOutMoving.map((_entry, index) => (
                                <Cell key={`cell-out-${index}`} fill="url(#outGradient)" />
                              ))}
                            </Bar>
                            <defs>
                              <linearGradient id="outGradient" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#ef4444" stopOpacity={0.85}/>
                                <stop offset="95%" stopColor="#dc2626" stopOpacity={0.95}/>
                              </linearGradient>
                            </defs>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Balanced Multiple Stock Dashboard Headers & Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-gradient-to-r from-zinc-50 to-zinc-100/40 p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-zinc-200/50 shadow-sm">
              <div className="space-y-1">
                <h3 className="text-xs font-black text-natural-text uppercase tracking-[0.2em] flex items-center gap-2">
                  <Box className="w-4 h-4 text-natural-accent" />
                  Multiple Stock Dashboard
                </h3>
                <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider leading-none">
                  Track individual item distributions across distinct locations
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
                {/* Group Toggles */}
                <div className="flex bg-zinc-200/60 p-1 rounded-2xl border border-zinc-300/30 font-bold shadow-inner w-full sm:w-auto">
                  <button
                    onClick={() => setSummaryTab('item')}
                    className={cn(
                      "flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2 text-[9px] font-black uppercase tracking-wider rounded-xl transition-all",
                      summaryTab === 'item' ? "bg-white text-natural-accent shadow-sm" : "text-zinc-500 hover:text-zinc-800"
                    )}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    By Item
                  </button>
                  <button
                    onClick={() => setSummaryTab('location')}
                    className={cn(
                      "flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2 text-[9px] font-black uppercase tracking-wider rounded-xl transition-all",
                      summaryTab === 'location' ? "bg-white text-natural-accent shadow-sm" : "text-zinc-500 hover:text-zinc-800"
                    )}
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    By Location
                  </button>
                </div>

                {/* Excel Export Button */}
                <button
                  onClick={() => handleExportCSV('balance')}
                  className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white py-2.5 px-4 rounded-2xl text-[9px] font-black uppercase tracking-wider transition-all shadow-sm w-full sm:w-auto"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Balance (Excel)
                </button>
              </div>
            </div>

            {stockSummary.length === 0 ? (
              <div className="text-center py-20 bg-white/50 rounded-[32px] border-2 border-dashed border-natural-border">
                <Box className="w-12 h-12 text-natural-muted/20 mx-auto mb-4" />
                <p className="text-natural-muted font-black text-xs uppercase tracking-widest">No stock data available</p>
              </div>
            ) : summaryTab === 'item' ? (
              /* GROUP BY ITEM VIEW */
              <div className="grid grid-cols-1 gap-3.5">
                {parsedStockData.items.map((item, idx) => {
                  const hasAllocations = Object.keys(item.locations).length > 0;
                  return (
                    <motion.div
                      key={item.barcode}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.04 }}
                      className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-natural-border shadow-sm hover:border-natural-accent transition-all group"
                    >
                      <div className="flex justify-between items-start mb-4">
                        <div className="min-w-0 pr-2">
                          <span className="px-2.5 py-0.5 bg-zinc-100 text-zinc-500 text-[8px] font-black uppercase tracking-wider rounded-md border border-zinc-200/50 inline-block mb-1.5">
                            {item.category}
                          </span>
                          <h4 className="font-sans font-black text-natural-text truncate uppercase tracking-tight text-base sm:text-lg leading-none mb-1">
                            {item.name}
                          </h4>
                          <div className="text-[10px] font-black text-natural-muted uppercase tracking-[0.2em]">
                            {item.barcode}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className={cn(
                            "text-2xl sm:text-3xl font-black tabular-nums tracking-tighter leading-none",
                            item.netStock > 0 ? "text-emerald-600" : item.netStock < 0 ? "text-red-500" : "text-natural-text"
                          )}>
                            {item.netStock}
                            <span className="text-xs ml-1 opacity-55 font-black uppercase">{item.uom}</span>
                          </div>
                          <div className="text-[9px] font-black text-natural-muted uppercase tracking-widest mt-1">Available</div>
                        </div>
                      </div>

                      {/* Cumulative Total Info */}
                      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                        <div className="bg-emerald-50/40 rounded-xl p-2 text-center border border-emerald-100/40">
                          <div className="text-[8px] font-black text-emerald-700/60 uppercase tracking-widest mb-0.5">Total Recv</div>
                          <div className="text-[11px] sm:text-xs font-black text-emerald-600 tabular-nums">{item.in}</div>
                        </div>
                        <div className="bg-red-50/40 rounded-xl p-2 text-center border border-red-100/40">
                          <div className="text-[8px] font-black text-red-700/60 uppercase tracking-widest mb-0.5">Total Sent</div>
                          <div className="text-[11px] sm:text-xs font-black text-red-500 tabular-nums">{item.out}</div>
                        </div>
                        <div className="bg-blue-50/40 rounded-xl p-2 text-center border border-blue-100/40">
                          <div className="text-[8px] font-black text-blue-700/60 uppercase tracking-widest mb-0.5">Last Audit</div>
                          <div className="text-[11px] sm:text-xs font-black text-blue-600 tabular-nums">
                            {item.lastAudit !== null ? item.lastAudit : '—'}
                          </div>
                        </div>
                      </div>

                      {/* Item Location Allocation Map */}
                      {hasAllocations && (
                        <div className="mt-4 pt-4 border-t border-zinc-100 space-y-2">
                          <div className="text-[9px] font-black text-zinc-400 uppercase tracking-[0.15em] leading-none flex items-center gap-1 mb-2.5">
                            <MapPin className="w-3 h-3 text-natural-accent" />
                            Stock Distribution by Location Zone
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {(Object.values(item.locations) as ItemStockAllocation[]).map((loc) => (
                              <div 
                                key={loc.locationName} 
                                className="flex justify-between items-center bg-zinc-50 hover:bg-zinc-100/40 border border-zinc-200/40 px-3 py-2.5 rounded-xl text-[10px] font-bold transition-all"
                              >
                                <span className="text-zinc-600 uppercase tracking-widest flex items-center gap-1.5 font-black leading-none">
                                  <span className="w-1.5 h-1.5 rounded-full bg-natural-accent animate-ping" />
                                  {loc.locationName}
                                </span>
                                <span className={cn(
                                  "font-black tracking-tight px-2 py-0.5 rounded-lg border",
                                  loc.net > 0 
                                    ? "text-emerald-700 bg-emerald-50 border-emerald-100" 
                                    : loc.net < 0 
                                      ? "text-red-700 bg-red-50 border-red-100" 
                                      : "text-zinc-500 bg-zinc-100/60 border-zinc-200"
                                )}>
                                  {loc.net > 0 ? `+${loc.net}` : loc.net} <span className="text-[8px] opacity-75">{item.uom}</span>
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            ) : (
              /* GROUP BY LOCATION VIEW */
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {parsedStockData.locations.map((loc, idx) => (
                  <motion.div
                    key={loc.locationName}
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: idx * 0.04 }}
                    className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-natural-border shadow-sm flex flex-col justify-between hover:border-natural-accent transition-all"
                  >
                    <div>
                      {/* Location Identifier Card Header */}
                      <div className="flex justify-between items-start pb-3 border-b border-zinc-100 mb-3.5">
                        <div className="min-w-0 pr-2">
                          <span className="text-[8px] font-black bg-blue-50 text-blue-700 border border-blue-100 rounded px-2 py-0.5 uppercase tracking-widest inline-block mb-1">
                            Storage Area Coordinates
                          </span>
                          <h4 className="font-black text-natural-text text-sm sm:text-base uppercase tracking-widest flex items-center gap-1.5 leading-none">
                            <MapPin className="w-4 h-4 text-natural-accent animate-pulse" />
                            {loc.locationName}
                          </h4>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-[9px] sm:text-xs font-black bg-zinc-100 text-zinc-650 px-2 sm:px-2.5 py-1 rounded-full uppercase tracking-wider">
                            {loc.uniqueItemsCount} {loc.uniqueItemsCount === 1 ? 'Item' : 'Items'}
                          </span>
                        </div>
                      </div>

                      {/* Storage Allocation Table / List - Compact scroll boundaries */}
                      <div className="max-h-[190px] overflow-y-auto pr-1 divide-y divide-zinc-100/70 border-b border-zinc-100/50 mb-4 pb-2 [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-thumb]:bg-zinc-200 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent">
                        {loc.items.map((subItem) => (
                          <div key={subItem.barcode} className="flex justify-between items-center py-2 hover:bg-zinc-50/50 px-1 rounded-lg transition-colors">
                            <div className="min-w-0 pr-3">
                              <p className="text-xs text-natural-text uppercase font-black truncate">{subItem.name}</p>
                              <p className="text-[8px] font-black text-natural-muted uppercase tracking-widest mt-0.5">{subItem.barcode}</p>
                            </div>
                            <div className="text-right shrink-0">
                              <span className={cn(
                                "text-[11px] sm:text-xs font-black px-2 py-1 rounded-lg border inline-block select-all cursor-copy",
                                subItem.netStock > 0 
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-100" 
                                  : subItem.netStock < 0 
                                    ? "bg-red-50 text-red-700 border-red-100" 
                                    : "bg-zinc-50 text-zinc-500 border-zinc-200"
                              )}>
                                {subItem.netStock > 0 ? `+${subItem.netStock}` : subItem.netStock} <span className="text-[8px] uppercase tracking-wider font-extrabold">{subItem.uom}</span>
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Aggregate volume diagnostics for location */}
                    <div className="grid grid-cols-2 gap-2 bg-zinc-50 p-2.5 rounded-2xl border border-zinc-200/40">
                      <div className="text-center">
                        <span className="text-[8px] font-black text-emerald-700/60 uppercase tracking-widest block mb-0.5">Recv (IN)</span>
                        <span className="text-xs font-black text-emerald-600 font-mono">{loc.totalIn}</span>
                      </div>
                      <div className="text-center">
                        <span className="text-[8px] font-black text-red-700/60 uppercase tracking-widest block mb-0.5">Sent (OUT)</span>
                        <span className="text-xs font-black text-red-500 font-mono">{loc.totalOut}</span>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
