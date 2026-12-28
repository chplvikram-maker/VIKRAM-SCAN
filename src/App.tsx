import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Toaster, toast } from 'react-hot-toast';
import {
  LogOut,
  Package,
  AlertCircle,
  RefreshCcw,
  WifiOff,
  CloudOff,
  Trash2,
  RotateCw,
  MapPin,
  ChevronRight,
  Search,
  X,
  PlusCircle,
  Clock,
  BarChart3,
  Edit2,
  PlayCircle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import { TEXT as t } from './lib/i18n';

import Login from './components/Login';
import InventoryForm from './components/InventoryForm';
import HistoryList from './components/HistoryList';
import LocationPicker from './components/LocationPicker';
import FeatureVideoModal from './components/FeatureVideoModal';
import { PRESET_LOCATIONS } from './lib/locations';
import { Product, HistoryEntry, ApiResponse, PendingSync } from './types';

const DEFAULT_PRODUCTS: Product[] = [];

type AppTab = 'entry' | 'list' | 'stock';

function normalizeHistoryEntry(raw: Partial<HistoryEntry>, index: number): HistoryEntry {
  const rawType = String(raw.type || 'IN').trim().toUpperCase();
  const type: 'IN' | 'OUT' | 'AUDIT' =
    rawType === 'OUT' ? 'OUT' : rawType === 'AUDIT' ? 'AUDIT' : 'IN';
  const qty = Number(raw.quantity);
  return {
    id: raw.id ? String(raw.id) : `srv-${index}-${String(raw.date || '')}`,
    date: raw.date ? String(raw.date) : new Date().toISOString(),
    barcode: String(raw.barcode || '').trim(),
    name: String(raw.name || 'Unnamed Product').trim(),
    category: String(raw.category || 'General').trim(),
    quantity: Number.isFinite(qty) ? qty : 0,
    uom: String(raw.uom || 'PCS').trim(),
    type,
    remarks: raw.remarks ? String(raw.remarks).trim() : '',
    deviceInfo: raw.deviceInfo ? String(raw.deviceInfo).trim() : '',
    location: raw.location ? String(raw.location).trim().toUpperCase() : '',
    username: raw.username ? String(raw.username).trim() : '',
  };
}

export default function App() {
  const [savedWorkers, setSavedWorkers] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('saved_workers');
      if (saved) return JSON.parse(saved);
      const current = localStorage.getItem('inventory_user');
      return current ? [current] : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('saved_workers', JSON.stringify(savedWorkers));
  }, [savedWorkers]);

  const [user, setUser] = useState<string | null>(
    localStorage.getItem('inventory_user')
  );
  const [activeTab, setActiveTab] = useState<AppTab>('entry');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [editingEntry, setEditingEntry] = useState<HistoryEntry | null>(null);
  const [showVideo, setShowVideo] = useState(false);

  const [history, setHistory] = useState<HistoryEntry[]>(() => {
    try {
      const saved = localStorage.getItem('inventory_history');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [allHistory, setAllHistory] = useState<HistoryEntry[]>(() => {
    try {
      const saved = localStorage.getItem('inventory_all_history');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [isRefreshingStock, setIsRefreshingStock] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isPollingRef = useRef(false);

  useEffect(() => {
    localStorage.setItem('inventory_history', JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    localStorage.setItem('inventory_all_history', JSON.stringify(allHistory));
  }, [allHistory]);

  const DEFAULT_SHEETS_API_URL =
    'https://script.google.com/macros/s/AKfycbyngCUBQ7IQRSwXnpBwefOBrGcV2d2wW0j4Ot26_o-nNyMaZGsdIiF2IbsA2r8yIxTk/exec';

  const [apiUrl, setApiUrl] = useState<string>(() => {
    const saved = localStorage.getItem('VITE_SHEETS_API_URL');
    if (saved && saved.startsWith('https://script.google.com')) return saved.trim();
    const envValue = import.meta.env.VITE_SHEETS_API_URL;
    if (envValue && !envValue.includes('...') && envValue.trim().startsWith('https://script.google.com')) {
      return envValue.trim();
    }
    return DEFAULT_SHEETS_API_URL;
  });

  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState(0);

  const [selectedLocation, setSelectedLocation] = useState<string>(() => {
    return localStorage.getItem('inventory_location') || 'A01';
  });
  const [showRackEditor, setShowRackEditor] = useState(false);

  useEffect(() => {
    localStorage.setItem('inventory_location', selectedLocation);
  }, [selectedLocation]);

  const [products, setProducts] = useState<Product[]>(() => {
    try {
      const saved = localStorage.getItem('master_products');
      return saved ? JSON.parse(saved) : DEFAULT_PRODUCTS;
    } catch {
      return DEFAULT_PRODUCTS;
    }
  });
  const [itemSearch, setItemSearch] = useState('');
  const [showItemDropdown, setShowItemDropdown] = useState(false);
  const searchWrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (
        searchWrapperRef.current &&
        !searchWrapperRef.current.contains(event.target as Node)
      ) {
        setShowItemDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  const [pendingSyncs, setPendingSyncs] = useState<PendingSync[]>(() => {
    try {
      const saved = localStorage.getItem('pending_inventory_syncs');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const pendingSyncsRef = useRef<PendingSync[]>(pendingSyncs);

  useEffect(() => {
    pendingSyncsRef.current = pendingSyncs;
    localStorage.setItem('pending_inventory_syncs', JSON.stringify(pendingSyncs));
  }, [pendingSyncs]);

  const mergeWithPending = useCallback(
    (serverEntries: HistoryEntry[], usernameFilter?: string): HistoryEntry[] => {
      const target = usernameFilter ? usernameFilter.trim().toLowerCase() : '';
      const pendingSubmits = pendingSyncsRef.current.filter((s) => {
        if (s.action !== 'submit_entry') return false;
        if (target && String(s.data.username || '').trim().toLowerCase() !== target) {
          return false;
        }
        return true;
      });
      if (pendingSubmits.length === 0) return serverEntries;

      // Skip any pending item that already arrived on the server
      const unconfirmed = pendingSubmits.filter((s) => {
        const sTime = new Date(s.timestamp).getTime();
        const sLoc = String(s.data.location || '').trim().toUpperCase();
        const sQty = Number(s.data.quantity) || 0;
        return !serverEntries.some((srv) => {
          const srvTime = new Date(srv.date).getTime();
          return (
            srv.barcode === s.data.barcode &&
            Number(srv.quantity) === sQty &&
            srv.type === s.data.type &&
            String(srv.location || '').trim().toUpperCase() === sLoc &&
            Math.abs(srvTime - sTime) < 120000
          );
        });
      });

      if (unconfirmed.length === 0) return serverEntries;
      const localEntries: HistoryEntry[] = unconfirmed.map((s) => ({
        id: `pending-${s.id}`,
        date: s.timestamp,
        barcode: s.data.barcode,
        name: s.data.name,
        category: s.data.category,
        quantity: Number(s.data.quantity) || 0,
        uom: s.data.uom,
        type: s.data.type,
        remarks: s.data.remarks,
        deviceInfo: s.data.deviceInfo,
        location: String(s.data.location || '').trim().toUpperCase(),
        username: s.data.username,
      }));
      return [...localEntries, ...serverEntries];
    },
    []
  );

  const [configInput, setConfigInput] = useState('');
  const deviceInfo = '';

  const filteredProducts = useMemo(() => {
    const term = itemSearch.trim().toLowerCase();
    if (!term) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(term) ||
        p.barcode.toLowerCase().includes(term) ||
        (p.category || '').toLowerCase().includes(term)
    );
  }, [products, itemSearch]);

  const fetchHistory = useCallback(
    async (username: string, options?: { silent?: boolean }) => {
      if (!apiUrl) return;
      const silent = options?.silent ?? false;
      const cleanName = username.trim();
      const titleCase =
        cleanName.charAt(0).toUpperCase() + cleanName.slice(1).toLowerCase();
      const variants = Array.from(
        new Set([
          cleanName,
          cleanName.toUpperCase(),
          titleCase,
          cleanName.toLowerCase(),
        ].filter(Boolean))
      );

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort('timeout'), 15000);

      try {
        const responses = await Promise.allSettled(
          variants.map(async (variant) => {
            const res = await fetch(
              `${apiUrl}?action=get_history&username=${encodeURIComponent(variant)}&_t=${Date.now()}`,
              {
                mode: 'cors',
                cache: 'no-store',
                signal: controller.signal,
              }
            );
            if (!res.ok) throw new Error(`Server ${res.status}`);
            const data: ApiResponse<HistoryEntry> = await res.json();
            return { variant, data };
          })
        );

        clearTimeout(timeoutId);

        const combined: HistoryEntry[] = [];
        const seen = new Set<string>();
        let anySuccess = false;
        let lastError = '';

        responses.forEach((result) => {
          if (result.status !== 'fulfilled') return;
          const { variant, data } = result.value;
          if (data.success && Array.isArray(data.history)) {
            anySuccess = true;
            data.history.forEach((raw, i) => {
              const entry = normalizeHistoryEntry(raw, i);
              if (!entry.username) entry.username = variant;
              const dedupeKey = `${entry.date}|${entry.barcode}|${entry.quantity}|${entry.type}|${entry.location}`;
              if (!seen.has(dedupeKey)) {
                seen.add(dedupeKey);
                combined.push(entry);
              }
            });
          } else if (data.error) {
            lastError = data.error;
          }
        });

        if (anySuccess) {
          combined.sort(
            (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
          );
          setHistory(mergeWithPending(combined, username));
        } else if (lastError && !silent) {
          toast.error(`List: ${lastError}`, { id: 'fetch-error' });
        }
      } catch (e) {
        clearTimeout(timeoutId);
        const isTimeout =
          controller.signal.aborted ||
          (e instanceof Error && e.name === 'AbortError');
        const msg = isTimeout
          ? 'Slow internet (Timeout)'
          : e instanceof Error
            ? e.message
            : 'Connection error';
        console.warn('History fetch failed:', msg);
        if (!silent) toast.error(msg, { id: 'fetch-error' });
      }
    },
    [apiUrl, mergeWithPending]
  );

  const fetchAllHistory = useCallback(
    async (options?: { silent?: boolean; currentUser?: string | null }) => {
      if (!apiUrl) return { ok: false, supportsAllHistory: false };
      const silent = options?.silent ?? true;
      const currentUser = options?.currentUser ?? user;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort('timeout'), 15000);

      try {
        const res = await fetch(
          `${apiUrl}?action=get_history&_t=${Date.now()}`,
          {
            mode: 'cors',
            cache: 'no-store',
            signal: controller.signal,
          }
        );

        clearTimeout(timeoutId);
        if (!res.ok) throw new Error(`Server ${res.status}`);

        const data: ApiResponse<HistoryEntry> = await res.json();
        if (data.success && Array.isArray(data.history)) {
          const normalized = data.history.map((e, i) => normalizeHistoryEntry(e, i));
          const hasAllSupport = Boolean(data.supportsAllHistory);

          if (hasAllSupport) {
            setAllHistory(mergeWithPending(normalized));
            if (currentUser) {
              const target = currentUser.trim().toLowerCase();
              const mine = normalized.filter(
                (entry) => String(entry.username || '').trim().toLowerCase() === target
              );
              setHistory(mergeWithPending(mine, currentUser));
            }
            return { ok: true, supportsAllHistory: true };
          }

          if (normalized.length > 0) {
            setAllHistory(mergeWithPending(normalized));
          } else {
            setAllHistory([]);
          }
          return { ok: true, supportsAllHistory: false };
        }
        return { ok: false, supportsAllHistory: false };
      } catch (e) {
        clearTimeout(timeoutId);
        if (!silent) {
          const msg = e instanceof Error ? e.message : 'Connection error';
          toast.error(msg, { id: 'fetch-all-error' });
        }
        return { ok: false, supportsAllHistory: false };
      }
    },
    [apiUrl, mergeWithPending, user]
  );

  const fetchProducts = useCallback(async () => {
    if (!apiUrl) return;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort('timeout'), 15000);

    try {
      const res = await fetch(`${apiUrl}?action=get_products&_t=${Date.now()}`, {
        mode: 'cors',
        cache: 'no-store',
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      if (!res.ok) throw new Error(`Server ${res.status}`);

      const data = await res.json();
      if (data.success && data.products) {
        setProducts(data.products);
        localStorage.setItem('master_products', JSON.stringify(data.products));
      } else {
        throw new Error(data.error || 'Could not load items');
      }
    } catch (e) {
      clearTimeout(timeoutId);
      const isTimeout =
        controller.signal.aborted ||
        (e instanceof Error && e.name === 'AbortError');
      const errorMsg = isTimeout
        ? 'Slow internet (Timeout)'
        : e instanceof Error
          ? e.message
          : 'Connection error';
      console.warn('Products fetch failed:', errorMsg);
      throw new Error(errorMsg);
    }
  }, [apiUrl]);

  const refreshLiveData = useCallback(
    async (options?: { silent?: boolean; includeProducts?: boolean }) => {
      if (!user || !apiUrl || !navigator.onLine || isPollingRef.current) return;
      const silent = options?.silent ?? true;
      isPollingRef.current = true;
      if (!silent) setIsRefreshingStock(true);
      try {
        const productsTask = options?.includeProducts
          ? fetchProducts().catch(() => {})
          : Promise.resolve();

        const allResult = await fetchAllHistory({ silent, currentUser: user });
        // Only make a second per-user request when the deployed script doesn't yet support all-history
        if (!allResult.supportsAllHistory) {
          await fetchHistory(user, { silent });
        }
        await productsTask;
      } finally {
        isPollingRef.current = false;
        if (!silent) setIsRefreshingStock(false);
      }
    },
    [user, apiUrl, fetchHistory, fetchAllHistory, fetchProducts]
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const syncOfflineData = useCallback(async () => {
    if (!isOnline || pendingSyncs.length === 0 || !apiUrl || isSyncing) return;

    setIsSyncing(true);
    setSyncProgress(0);

    const itemsToSync = pendingSyncs.filter(
      (s) => (s.attempts || 0) < 10 && s.status !== 'syncing'
    );
    if (itemsToSync.length === 0) {
      setIsSyncing(false);
      return;
    }

    const toastId = toast.loading(t.syncSending);
    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < itemsToSync.length; i++) {
      const syncItem = itemsToSync[i];
      setPendingSyncs((prev) =>
        prev.map((s) => (s.id === syncItem.id ? { ...s, status: 'syncing' } : s))
      );

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort('timeout'), 15000);

      try {
        const fetchPromise = fetch(apiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain' },
          body: JSON.stringify({
            action: syncItem.action,
            ...syncItem.data,
          }),
          signal: controller.signal,
        });
        const delayPromise = new Promise((resolve) => setTimeout(resolve, 1500));
        const [res] = await Promise.all([fetchPromise, delayPromise]);
        clearTimeout(timeoutId);

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data: ApiResponse<unknown> = await res.json();
        if (data.success) {
          setPendingSyncs((prev) => prev.filter((s) => s.id !== syncItem.id));
          successCount++;
        } else {
          setPendingSyncs((prev) =>
            prev.map((s) =>
              s.id === syncItem.id
                ? {
                    ...s,
                    status: 'failed',
                    lastError: data.error || 'Server rejected',
                    attempts: (s.attempts || 0) + 1,
                  }
                : s
            )
          );
          failCount++;
        }
      } catch (e) {
        clearTimeout(timeoutId);
        const isTimeout =
          controller.signal.aborted ||
          (e instanceof Error && e.name === 'AbortError');
        const errorMsg = isTimeout
          ? 'Timeout'
          : e instanceof Error
            ? e.message
            : 'Network error';
        setPendingSyncs((prev) =>
          prev.map((s) =>
            s.id === syncItem.id
              ? {
                  ...s,
                  status: 'failed',
                  lastError: errorMsg,
                  attempts: (s.attempts || 0) + 1,
                }
              : s
          )
        );
        failCount++;
      }

      setSyncProgress(((i + 1) / itemsToSync.length) * 100);
    }

    setIsSyncing(false);
    setSyncProgress(0);

    if (successCount > 0) {
      toast.success(`${t.toastSaved}: ${successCount}`, { id: toastId });
      if (user) {
        refreshLiveData({ silent: true });
      }
    } else if (failCount > 0) {
      toast.error(t.syncError, { id: toastId });
    } else {
      toast.dismiss(toastId);
    }
  }, [isOnline, pendingSyncs, apiUrl, isSyncing, user, refreshLiveData]);

  const removePendingSync = (id: string) => {
    setPendingSyncs((prev) => prev.filter((s) => s.id !== id));
    toast.success(t.toastSyncRemoved);
  };

  const retrySyncItem = async (id: string) => {
    if (!isOnline || !apiUrl) {
      toast.error(t.toastNeedNet);
      return;
    }

    const item = pendingSyncs.find((s) => s.id === id);
    if (!item) return;

    const toastId = toast.loading(t.syncSending);
    setPendingSyncs((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: 'syncing' } : s))
    );

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort('timeout'), 20000);

    try {
      const fetchPromise = fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: item.action,
          ...item.data,
        }),
        signal: controller.signal,
      });
      const delayPromise = new Promise((resolve) => setTimeout(resolve, 1500));
      const [res] = await Promise.all([fetchPromise, delayPromise]);
      clearTimeout(timeoutId);

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data: ApiResponse<unknown> = await res.json();
      if (data.success) {
        setPendingSyncs((prev) => prev.filter((s) => s.id !== id));
        toast.success(t.toastSaved, { id: toastId });
        if (user) {
          refreshLiveData({ silent: true });
        }
      } else {
        setPendingSyncs((prev) =>
          prev.map((s) =>
            s.id === id
              ? {
                  ...s,
                  lastError: data.error || 'Server rejected',
                  attempts: (s.attempts || 0) + 1,
                  status: 'failed',
                }
              : s
          )
        );
        toast.error(data.error || t.syncError, { id: toastId });
      }
    } catch (e) {
      clearTimeout(timeoutId);
      const isTimeout =
        controller.signal.aborted ||
        (e instanceof Error && e.name === 'AbortError');
      const errorMsg = isTimeout
        ? 'Timeout'
        : e instanceof Error
          ? e.message
          : 'Network error';
      setPendingSyncs((prev) =>
        prev.map((s) =>
          s.id === id
            ? {
                ...s,
                lastError: errorMsg,
                attempts: (s.attempts || 0) + 1,
                status: 'failed',
              }
            : s
        )
      );
      toast.error(errorMsg, { id: toastId });
    }
  };

  // Auto-sync when back online
  useEffect(() => {
    if (!isOnline) return;
    setPendingSyncs((prev) => {
      const needsReset = prev.some(
        (s) => s.status === 'failed' || (s.attempts || 0) > 0
      );
      if (!needsReset) return prev;
      return prev.map((s) => ({ ...s, status: 'pending', attempts: 0 }));
    });
    if (pendingSyncs.length > 0) {
      syncOfflineData();
    }
  }, [isOnline, syncOfflineData]);

  // Periodic background auto-sync timer
  useEffect(() => {
    if (!isOnline || pendingSyncs.length === 0 || isSyncing) return;
    const hasItems = pendingSyncs.some(
      (s) => s.status !== 'syncing' && (s.attempts || 0) < 10
    );
    if (!hasItems) return;

    const interval = setInterval(() => {
      syncOfflineData();
    }, 15000);
    return () => clearInterval(interval);
  }, [isOnline, pendingSyncs, isSyncing, syncOfflineData]);

  const handleSaveApiUrl = (url: string) => {
    const cleanUrl = url.trim();
    if (cleanUrl.startsWith('https://script.google.com')) {
      localStorage.setItem('VITE_SHEETS_API_URL', cleanUrl);
      setApiUrl(cleanUrl);
      toast.success(t.toastUrlSaved);
    } else {
      toast.error(t.toastUrlBad);
    }
  };

  useEffect(() => {
    if (!user || !apiUrl) return;

    // Initial full load
    refreshLiveData({ silent: true, includeProducts: true });

    // Live auto-sync every 10s so all users see updated stocks & rack locations
    let tick = 0;
    const interval = setInterval(() => {
      if (document.hidden || !navigator.onLine || isSubmitting || isSyncing) return;
      tick++;
      refreshLiveData({ silent: true, includeProducts: tick % 6 === 0 });
    }, 10000);

    // Instant refresh when user unlocks phone or returns to app tab
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        refreshLiveData({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [user, apiUrl, isSubmitting, isSyncing, refreshLiveData]);

  const handleLogin = (username: string) => {
    const cleaned = username.trim();
    if (!user || user.toLowerCase() !== cleaned.toLowerCase()) {
      setHistory([]);
    }
    setUser(cleaned);
    localStorage.setItem('inventory_user', cleaned);
    setSavedWorkers((prev) => {
      const exists = prev.some((w) => w.toLowerCase() === cleaned.toLowerCase());
      return exists ? prev : [cleaned, ...prev].slice(0, 12);
    });
    toast.success(`${t.toastWelcome}, ${cleaned}`);
  };

  const handleRemoveWorker = (worker: string) => {
    setSavedWorkers((prev) => prev.filter((w) => w !== worker));
  };

  const handleLogout = () => {
    setUser(null);
    setHistory([]);
    localStorage.removeItem('inventory_user');
    setActiveTab('entry');
  };

  const handleSubmitEntry = async (
    quantity: number,
    type: 'IN' | 'OUT' | 'AUDIT' = 'IN',
    remarks?: string,
    location?: string
  ) => {
    const product = selectedProduct;
    if (!product || !user || !apiUrl) return;

    setIsSubmitting(true);
    const chosenLoc = (location || selectedLocation || 'A01').trim().toUpperCase();
    setSelectedLocation(chosenLoc);

    const entryData = {
      username: user,
      barcode: product.barcode,
      name: product.name,
      category: product.category,
      uom: product.uom,
      quantity,
      type,
      remarks,
      deviceInfo,
      location: chosenLoc,
    };

    const tempId = crypto.randomUUID();
    const optimisticEntry: HistoryEntry = {
      id: tempId,
      date: new Date().toISOString(),
      ...entryData,
    };
    setHistory((prev) => [optimisticEntry, ...prev]);
    setAllHistory((prev) => (prev.length > 0 ? [optimisticEntry, ...prev] : prev));

    if (!isOnline) {
      const newSync: PendingSync = {
        id: crypto.randomUUID(),
        action: 'submit_entry',
        data: entryData,
        timestamp: new Date().toISOString(),
        status: 'pending',
        attempts: 0,
      };
      setPendingSyncs((prev) => [...prev, newSync]);
      toast.success(t.toastSavedOffline);
      setSelectedProduct(null);
      setIsSubmitting(false);
      return;
    }

    const toastId = toast.loading(t.toastLogging);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort('timeout'), 15000);

    try {
      const fetchPromise = fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: 'submit_entry',
          ...entryData,
        }),
        signal: controller.signal,
      });
      const delayPromise = new Promise((resolve) => setTimeout(resolve, 1500));
      const [res] = await Promise.all([fetchPromise, delayPromise]);
      clearTimeout(timeoutId);

      if (!res.ok) throw new Error(`Server ${res.status}`);

      const data: ApiResponse<unknown> = await res.json();
      if (data.success) {
        toast.success(`${t.toastSaved}: ${quantity} ${product.uom}`, {
          id: toastId,
          duration: 2200,
        });
        setSelectedProduct(null);
        refreshLiveData({ silent: true });
      } else {
        setHistory((prev) => prev.filter((e) => e.id !== tempId));
        setAllHistory((prev) => prev.filter((e) => e.id !== tempId));
        toast.error(data.error || 'Could not save', { id: toastId });
      }
    } catch {
      clearTimeout(timeoutId);
      const newSync: PendingSync = {
        id: crypto.randomUUID(),
        action: 'submit_entry',
        data: entryData,
        timestamp: new Date().toISOString(),
        status: 'pending',
        attempts: 0,
      };
      setPendingSyncs((prev) => [...prev, newSync]);
      toast.success(t.toastSavedLowSignal, { id: toastId });
      setSelectedProduct(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditLast = () => {
    if (history.length === 0) return;
    setEditingEntry(history[0]);
  };

  const handleUpdateEntry = async (
    quantity: number,
    type: 'IN' | 'OUT' | 'AUDIT' = 'IN',
    remarks?: string,
    location?: string
  ) => {
    if (!editingEntry || !user || !apiUrl) return;

    setIsSubmitting(true);
    const toastId = toast.loading(t.toastUpdating, { id: 'edit-entry' });

    const chosenLoc = (
      location !== undefined
        ? location
        : editingEntry.location || selectedLocation
    )
      .trim()
      .toUpperCase();

    const updateData = {
      id: editingEntry.id,
      username: user,
      barcode: editingEntry.barcode,
      name: editingEntry.name,
      category: editingEntry.category,
      uom: editingEntry.uom,
      quantity,
      type,
      remarks,
      deviceInfo,
      location: chosenLoc,
    };

    const applyLocalEdit = () => {
      setHistory((prev) =>
        prev.map((item, idx) =>
          item.id === editingEntry.id || (!editingEntry.id && idx === 0)
            ? { ...item, quantity, type, remarks, location: chosenLoc }
            : item
        )
      );
      setAllHistory((prev) =>
        prev.map((item) =>
          item.id === editingEntry.id
            ? { ...item, quantity, type, remarks, location: chosenLoc }
            : item
        )
      );
    };

    if (!isOnline) {
      setPendingSyncs((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          action: 'update_last_entry',
          data: updateData,
          timestamp: new Date().toISOString(),
          status: 'pending',
          attempts: 0,
        },
      ]);
      applyLocalEdit();
      toast.success(t.toastSavedOffline, { id: toastId });
      setEditingEntry(null);
      setIsSubmitting(false);
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort('timeout'), 15000);

    try {
      const fetchPromise = fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: 'update_last_entry',
          ...updateData,
        }),
        signal: controller.signal,
      });
      const delayPromise = new Promise((resolve) => setTimeout(resolve, 1500));
      const [res] = await Promise.all([fetchPromise, delayPromise]);
      clearTimeout(timeoutId);

      const data = await res.json();
      if (data.success) {
        toast.success(t.toastUpdated, { id: toastId });
        setEditingEntry(null);
        refreshLiveData({ silent: true });
      } else {
        toast.error(data.error || 'Could not update', { id: toastId });
      }
    } catch {
      clearTimeout(timeoutId);
      setPendingSyncs((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          action: 'update_last_entry',
          data: updateData,
          timestamp: new Date().toISOString(),
          status: 'pending',
          attempts: 0,
        },
      ]);
      applyLocalEdit();
      toast.success(t.toastSavedLowSignal, { id: toastId });
      setEditingEntry(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Worker Login Screen
  if (!user) {
    return (
      <>
        <Toaster position="top-center" />
        <Login
          onLogin={handleLogin}
          savedWorkers={savedWorkers}
          onRemoveWorker={handleRemoveWorker}
        />
      </>
    );
  }

  // One-Time Google Sheet Setup Screen
  if (!apiUrl) {
    return (
      <div className="min-h-dvh bg-natural-screen flex items-center justify-center px-5 py-10">
        <Toaster position="top-center" />
        <div className="w-full max-w-sm space-y-6">
          <div className="text-center space-y-2.5">
            <div className="w-16 h-16 bg-amber-100 rounded-2xl flex items-center justify-center mx-auto">
              <AlertCircle className="w-8 h-8 text-amber-700" />
            </div>
            <h1 className="text-2xl font-extrabold text-natural-text">
              {t.setupTitle}
            </h1>
            <p className="text-sm text-natural-muted">{t.setupSubtitle}</p>
          </div>

          <div className="bg-white border border-natural-border rounded-3xl p-4 space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="sheet-url"
                className="block text-sm font-bold text-natural-text"
              >
                {t.setupLabel}
              </label>
              <input
                id="sheet-url"
                type="url"
                value={configInput}
                onChange={(e) => setConfigInput(e.target.value)}
                placeholder={t.setupPlaceholder}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveApiUrl(configInput);
                }}
                className="w-full min-h-[52px] px-4 bg-natural-screen rounded-2xl border border-natural-border focus:border-natural-accent text-sm outline-none"
              />
            </div>

            <div className="bg-natural-screen border border-natural-border/80 rounded-2xl p-3.5 text-xs text-natural-muted space-y-1.5">
              <p className="font-bold text-natural-text">{t.setupStepsTitle}</p>
              <ol className="list-decimal list-inside space-y-1 leading-relaxed">
                <li>{t.setupStep1}</li>
                <li>{t.setupStep2}</li>
                <li>{t.setupStep3}</li>
              </ol>
            </div>

            <button
              type="button"
              onClick={() => handleSaveApiUrl(configInput)}
              className="w-full min-h-[54px] rounded-2xl bg-natural-accent text-white text-base font-bold active:scale-[0.99]"
            >
              {t.setupBtn}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const lastEntry = history[0];

  return (
    <div className="min-h-dvh bg-natural-bg">
      <div className="min-h-dvh max-w-md mx-auto bg-natural-screen flex flex-col relative shadow-sm">
        <Toaster
          position="top-center"
          toastOptions={{
            className: 'text-sm font-bold rounded-2xl',
          }}
        />

        {/* Compact Mobile Top Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-natural-border px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 bg-natural-accent rounded-xl flex items-center justify-center shrink-0">
              <Package className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-base font-extrabold text-natural-text tracking-tight truncate">
                  {t.brand}
                </h1>
                {!isOnline && (
                  <WifiOff
                    className="w-4 h-4 text-red-700 shrink-0"
                    aria-label="No internet"
                  />
                )}
              </div>
              <div className="text-xs font-semibold text-natural-muted truncate">
                {user}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowRackEditor(false);
                setShowItemDropdown(false);
                setShowVideo(true);
              }}
              aria-label="Watch feature video"
              className="min-h-[44px] px-3 rounded-xl bg-natural-accent/10 active:bg-natural-accent/20 text-natural-accent text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <PlayCircle className="w-4 h-4" />
              <span>Video</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Change worker"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-natural-bg active:bg-natural-border text-natural-text flex items-center justify-center shrink-0"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Main Scrollable Content */}
        <main className="flex-1 px-4 pt-4 pb-28 space-y-4">
          {/* Plain-English Pending Sync Banner */}
          {pendingSyncs.length > 0 && (
            <section className="bg-amber-50 border border-amber-300 rounded-2xl overflow-hidden">
              <div className="p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                    {isSyncing ? (
                      <RefreshCcw className="w-5 h-5 animate-spin" />
                    ) : (
                      <CloudOff className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-amber-950 leading-snug">
                      {isSyncing
                        ? t.syncSending
                        : `${pendingSyncs.length} ${
                            pendingSyncs.length === 1
                              ? t.syncWaitingOne
                              : t.syncWaiting
                          }`}
                    </div>
                    {!isOnline ? (
                      <div className="text-xs text-amber-900 mt-0.5">
                        {t.syncNoNet}
                      </div>
                    ) : (
                      pendingSyncs.some((s) => s.status === 'failed') && (
                        <div className="text-xs font-bold text-red-700 mt-0.5">
                          {t.syncError}
                        </div>
                      )
                    )}
                  </div>
                </div>

                {!isSyncing && (
                  <button
                    type="button"
                    onClick={syncOfflineData}
                    disabled={
                      !isOnline || pendingSyncs.every((s) => (s.attempts || 0) >= 10)
                    }
                    className="min-h-[42px] px-3.5 rounded-xl bg-amber-900 disabled:opacity-40 text-white text-xs font-bold shrink-0"
                  >
                    {t.syncSendNow}
                  </button>
                )}
              </div>

              {isSyncing && (
                <div className="px-3.5 pb-3">
                  <div className="h-1.5 w-full bg-amber-200 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${syncProgress}%` }}
                      className="h-full bg-amber-700"
                    />
                  </div>
                </div>
              )}

              {pendingSyncs.some((s) => s.status === 'failed') && (
                <div className="border-t border-amber-200 bg-white divide-y divide-amber-100 max-h-48 overflow-y-auto">
                  {pendingSyncs
                    .filter((s) => s.status === 'failed')
                    .map((sync) => (
                      <div
                        key={sync.id}
                        className="p-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-natural-text truncate">
                            {sync.data.name}
                          </div>
                          <div className="text-xs text-red-700">
                            {t.syncAttempt} {sync.attempts}/10 · {sync.lastError}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => retrySyncItem(sync.id)}
                            disabled={!isOnline || isSyncing}
                            aria-label={t.syncRetry}
                            className="min-w-[40px] min-h-[40px] rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center"
                          >
                            <RotateCw className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removePendingSync(sync.id)}
                            disabled={isSyncing}
                            aria-label={t.syncDelete}
                            className="min-w-[40px] min-h-[40px] rounded-xl bg-red-50 text-red-700 flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 1: ADD STOCK (Mobile 2-Step Screen) */}
          {activeTab === 'entry' && (
            <div className="space-y-4">
              {/* Step 1: Choose Location */}
              <section className="bg-white border border-natural-border rounded-3xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-natural-accent">
                      {t.step1Label}
                    </div>
                    <h2 className="text-base font-extrabold text-natural-text">
                      {t.step1Title}
                    </h2>
                  </div>
                </div>

                {/* Big Current Rack Tap Card */}
                <button
                  type="button"
                  onClick={() => setShowRackEditor((v) => !v)}
                  className="w-full px-3.5 py-3 rounded-2xl bg-natural-screen border border-natural-border active:bg-natural-bg flex items-center gap-3 text-left"
                >
                  <div className="w-11 h-11 rounded-xl bg-natural-accent/10 text-natural-accent flex items-center justify-center shrink-0">
                    <MapPin className="w-6 h-6" />
                  </div>
                  <div className="font-mono text-3xl font-bold text-natural-text tracking-tight truncate">
                    {selectedLocation || t.unassigned}
                  </div>
                </button>

                <AnimatePresence initial={false}>
                  {showRackEditor && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.15 }}
                      className="pt-1"
                    >
                      <LocationPicker
                        value={selectedLocation}
                        onChange={(loc) => setSelectedLocation(loc)}
                        onSelect={() => setShowRackEditor(false)}
                        presetLocations={PRESET_LOCATIONS}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Quick Last Entry Reminder / Fix */}
                {lastEntry && (
                  <div className="pt-3 border-t border-natural-border/70 flex items-center justify-between gap-2.5">
                    <div className="min-w-0">
                      <div className="text-xs text-natural-muted font-semibold">
                        {t.lastDone}
                      </div>
                      <div className="text-sm font-bold text-natural-text truncate">
                        {lastEntry.name}
                      </div>
                      <div className="text-xs font-mono text-natural-muted">
                        {lastEntry.type === 'IN'
                          ? '+'
                          : lastEntry.type === 'OUT'
                            ? '-'
                            : '='}
                        {lastEntry.quantity} {lastEntry.uom} ·{' '}
                        {lastEntry.location || t.unassigned}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleEditLast}
                      className="min-h-[42px] px-3.5 rounded-xl bg-natural-bg border border-natural-border text-xs font-bold text-natural-text flex items-center gap-1.5 shrink-0"
                    >
                      <Edit2 className="w-4 h-4" />
                      {t.editLast}
                    </button>
                  </div>
                )}
              </section>

              {/* Step 2: Search Bottle with Click/Focus Dropdown */}
              <section className="bg-white border border-natural-border rounded-3xl p-4 space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-natural-accent">
                      {t.step2Label}
                    </div>
                    <h2 className="text-base font-extrabold text-natural-text">
                      {t.step2Title}
                    </h2>
                    {products.length > 0 && (
                      <div className="text-xs text-natural-muted mt-0.5">
                        {filteredProducts.length} / {products.length} {t.itemsCount}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      toast.promise(fetchProducts(), {
                        loading: t.toastRefreshLoading,
                        success: t.toastRefreshDone,
                        error: t.toastRefreshFail,
                      });
                    }}
                    className="min-h-[44px] px-3.5 rounded-xl bg-natural-bg active:bg-natural-border border border-natural-border text-sm font-bold text-natural-text flex items-center gap-1.5 shrink-0"
                  >
                    <RefreshCcw className="w-4 h-4" />
                    {t.refreshItems}
                  </button>
                </div>

                {/* Search Input + Dropdown */}
                <div ref={searchWrapperRef} className="space-y-2.5">
                  <div className="relative">
                    <Search className="w-5 h-5 text-natural-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={itemSearch}
                      onFocus={() => setShowItemDropdown(true)}
                      onClick={() => setShowItemDropdown(true)}
                      onChange={(e) => {
                        setItemSearch(e.target.value);
                        setShowItemDropdown(true);
                      }}
                      placeholder={t.searchItemPlaceholder}
                      className="w-full min-h-[54px] pl-11 pr-12 bg-natural-screen rounded-2xl border border-natural-border focus:border-natural-accent text-base font-medium text-natural-text placeholder:text-natural-muted/75 outline-none"
                    />
                    {itemSearch && (
                      <button
                        type="button"
                        onClick={() => {
                          setItemSearch('');
                          setShowItemDropdown(true);
                        }}
                        aria-label={t.clearSearch}
                        className="min-w-[44px] min-h-[44px] absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center text-natural-muted"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    )}
                  </div>

                  {/* Item Rows Dropdown */}
                  <AnimatePresence initial={false}>
                    {showItemDropdown && products.length > 0 && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.15 }}
                      >
                        {filteredProducts.length === 0 ? (
                          <div className="rounded-2xl border border-natural-border bg-white p-7 text-center space-y-3 shadow-sm">
                            <p className="text-base font-bold text-natural-text">
                              {t.noItemsFound}
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setItemSearch('');
                                setShowItemDropdown(true);
                              }}
                              className="min-h-[44px] px-5 rounded-xl bg-natural-bg text-sm font-bold text-natural-text"
                            >
                              {t.clearSearch}
                            </button>
                          </div>
                        ) : (
                          <div className="max-h-[52vh] overflow-y-auto border border-natural-border rounded-2xl divide-y divide-natural-border/70 bg-white shadow-sm">
                            {filteredProducts.map((prod) => (
                              <button
                                key={prod.barcode}
                                type="button"
                                onClick={() => {
                                  setSelectedProduct(prod);
                                  setShowItemDropdown(false);
                                }}
                                className="w-full min-h-[68px] px-3.5 py-3 text-left bg-white active:bg-natural-bg transition-colors flex items-center justify-between gap-3"
                              >
                                <div className="min-w-0 flex-1 space-y-0.5">
                                  <div className="text-base font-bold text-natural-text leading-snug break-words">
                                    {prod.name}
                                  </div>
                                  <div className="text-xs text-natural-muted flex flex-wrap items-center gap-x-1.5">
                                    <span className="font-mono">{prod.barcode}</span>
                                    {prod.category && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span>{prod.category}</span>
                                      </>
                                    )}
                                    <span aria-hidden="true">·</span>
                                    <span>
                                      {prod.pcsPerBox || 10} {prod.uom}/Box
                                    </span>
                                  </div>
                                </div>

                                <ChevronRight className="w-5 h-5 text-natural-muted shrink-0" />
                              </button>
                            ))}
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {products.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-natural-border p-8 text-center space-y-2">
                    <Package className="w-10 h-10 text-natural-muted/50 mx-auto" />
                    <p className="text-base font-bold text-natural-text">
                      {t.noItemsYet}
                    </p>
                    <p className="text-sm text-natural-muted">
                      {t.noItemsYetHelp}
                    </p>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB 2: MY LIST */}
          {activeTab === 'list' && (
            <HistoryList
              entries={history}
              onEditLast={handleEditLast}
              mode="activity"
              onGoToEntry={() => setActiveTab('entry')}
            />
          )}

          {/* TAB 3: ALL STOCK & REPORT */}
          {activeTab === 'stock' && (
            <HistoryList
              entries={allHistory.length > 0 ? allHistory : history}
              onEditLast={handleEditLast}
              mode="summary"
              products={products}
              presetLocations={PRESET_LOCATIONS}
              onRefresh={() => refreshLiveData({ silent: false, includeProducts: true })}
              isRefreshing={isRefreshingStock}
            />
          )}
        </main>

        {/* Fixed Mobile Bottom Navigation */}
        <nav
          aria-label="Main navigation"
          className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-30 bg-white border-t border-natural-border pb-safe"
        >
          <div className="grid grid-cols-3 h-[68px]">
            {(
              [
                { id: 'entry', label: t.navEntry, Icon: PlusCircle },
                { id: 'list', label: t.navList, Icon: Clock },
                { id: 'stock', label: t.navStock, Icon: BarChart3 },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveTab(id);
                    if (id === 'stock' || id === 'list') {
                      refreshLiveData({ silent: true, includeProducts: id === 'stock' });
                    }
                  }}
                  className={cn(
                    'flex flex-col items-center justify-center gap-1 transition-colors',
                    active ? 'text-natural-accent' : 'text-natural-muted'
                  )}
                >
                  <Icon className={cn('w-6 h-6', active && 'stroke-[2.5]')} />
                  <span
                    className={cn(
                      'text-xs leading-none',
                      active ? 'font-extrabold' : 'font-semibold'
                    )}
                  >
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* New Entry Bottom Sheet */}
        <AnimatePresence>
          {selectedProduct && (
            <InventoryForm
              product={selectedProduct}
              isSubmitting={isSubmitting}
              initialLocation={selectedLocation}
              presetLocations={PRESET_LOCATIONS}
              onSubmit={(qty, type, remarks, location) =>
                handleSubmitEntry(qty, type, remarks, location)
              }
              onCancel={() => setSelectedProduct(null)}
            />
          )}
        </AnimatePresence>

        {/* Edit Last Entry Bottom Sheet */}
        <AnimatePresence>
          {editingEntry && (
            <InventoryForm
              product={{
                barcode: editingEntry.barcode,
                name: editingEntry.name,
                category: editingEntry.category,
                uom: editingEntry.uom,
                pcsPerBox:
                  products.find((p) => p.barcode === editingEntry.barcode)
                    ?.pcsPerBox || 10,
              }}
              initialQuantity={editingEntry.quantity}
              initialType={editingEntry.type}
              initialRemarks={editingEntry.remarks}
              initialLocation={editingEntry.location || selectedLocation}
              presetLocations={PRESET_LOCATIONS}
              isSubmitting={isSubmitting}
              onSubmit={(qty, type, remarks, location) =>
                handleUpdateEntry(qty, type, remarks, location)
              }
              onCancel={() => setEditingEntry(null)}
              title={t.formEditTitle}
            />
          )}
        </AnimatePresence>

        {/* Animated Feature Explainer Video Modal */}
        <AnimatePresence>
          {showVideo && (
            <FeatureVideoModal onClose={() => setShowVideo(false)} />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
