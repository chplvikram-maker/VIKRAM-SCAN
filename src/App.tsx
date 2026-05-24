import { useState, useEffect, useCallback } from 'react';
import { Toaster, toast } from 'react-hot-toast';
import { LogOut, PackageSearch, AlertCircle, RefreshCcw, Wifi, WifiOff, CloudOff, CloudUpload, Check, Trash2, RotateCw, Edit2, MapPin, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';

import Login from './components/Login';
import InventoryForm from './components/InventoryForm';
import HistoryList from './components/HistoryList';
import { Product, HistoryEntry, ApiResponse, PendingSync } from './types';
import { playScanSound, triggerVibrate } from './lib/utils';

const RAW_API_URL = import.meta.env.VITE_SHEETS_API_URL;
const API_URL = RAW_API_URL?.trim();

const DEFAULT_PRODUCTS: Product[] = [];

const PRESET_LOCATIONS = [
  "A01", "A02", "A03", "A04", "A05", "A06", "A07", "A08",
  "B01", "B02", "B03", "B04", "B05", "B06", "B07",
  "C01", "C02", "C03", "C04", "C05", "C06", "C07", "C08", "C09", "C10",
  "D01", "D02", "D03", "D04", "D05", "D06", "D07", "D08", "D09", "D10", "D11", "D12", "D13", "D14", "D15", "D16", "D17",
  "PA01", "PA02", "PA03", "PA04", "PA05", "PA06", "PA07", "PA08", "PA09", "PA10", "PA11", "PA12", "PA13", "PA14", "PA15", "PA16", "PA17", "PA18", "PA19", "PA20", "PA21", "PA22", "PA23", "PA24", "PA25",
  "PB01", "PB02", "PB03", "PB04", "PB05", "PB06", "PB07", "PB08", "PB09", "PB10", "PB11", "PB12", "PB13", "PB14", "PB15", "PB16", "PB17", "PB18", "PB19", "PB20", "PB21", "PB22", "PB23", "PB24",
  "PC01", "PC02", "PC03", "PC04", "PC05", "PC06", "PC07", "PC08", "PC09", "PC10", "PC11", "PC12", "PC13", "PC14", "PC15", "PC16", "PC17", "PC18", "PC19", "PC20", "PC21", "PC22", "PC23", "PC24",
  "PD01", "PD02", "PD03", "PD04", "PD05", "PD06", "PD07", "PD08", "PD09", "PD10", "PD11", "PD12", "PD13", "PD14", "PD15", "PD16", "PD17", "PD18", "PD19", "PD20", "PD21", "PD22", "PD23", "PD24", "PD25", "PD26", "PD27", "PD28", "PD29", "PD30", "PD31", "PD32", "PD33", "PD34", "PD35"
];

export default function App() {
  const [user, setUser] = useState<string | null>(localStorage.getItem('inventory_user'));
  const [scannedProduct, setScannedProduct] = useState<Product | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>(() => {
    const saved = localStorage.getItem('inventory_history');
    return saved ? JSON.parse(saved) : [];
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    localStorage.setItem('inventory_history', JSON.stringify(history));
  }, [history]);
  const [isFetching, setIsFetching] = useState(false);

  const [apiUrl, setApiUrl] = useState<string>(() => {
    const saved = localStorage.getItem('VITE_SHEETS_API_URL');
    if (saved) return saved;
    const envValue = import.meta.env.VITE_SHEETS_API_URL;
    return (envValue && !envValue.includes('...')) ? envValue.trim() : '';
  });

  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState(0);
  const [quickScanMode, setQuickScanMode] = useState(() => {
    return localStorage.getItem('quick_scan_mode') === 'true';
  });
  const [quickScanType, setQuickScanType] = useState<'IN' | 'OUT' | 'AUDIT'>(() => {
    return (localStorage.getItem('quick_scan_type') as 'IN' | 'OUT' | 'AUDIT') || 'IN';
  });

  const [selectedLocation, setSelectedLocation] = useState<string>(() => {
    return localStorage.getItem('inventory_location') || 'A01';
  });

  const [products, setProducts] = useState<Product[]>(() => {
    const saved = localStorage.getItem('master_products');
    return saved ? JSON.parse(saved) : DEFAULT_PRODUCTS;
  });
  const [itemSearch, setItemSearch] = useState('');
  const [itemDropdownOpen, setItemDropdownOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem('quick_scan_mode', String(quickScanMode));
    localStorage.setItem('quick_scan_type', quickScanType);
    localStorage.setItem('inventory_location', selectedLocation);
  }, [quickScanMode, quickScanType, selectedLocation]);
  const [pendingSyncs, setPendingSyncs] = useState<PendingSync[]>(() => {
    const saved = localStorage.getItem('pending_inventory_syncs');
    return saved ? JSON.parse(saved) : [];
  });

  const [configInput, setConfigInput] = useState('');
  const deviceInfo = '';

  const fetchHistory = useCallback(async (username: string) => {
    if (!apiUrl) return;
    
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000); // 5s timeout for fast UI response

      const res = await fetch(`${apiUrl}?action=get_history&username=${encodeURIComponent(username)}`, {
        mode: 'cors',
        cache: 'no-cache',
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      if (!res.ok) {
        throw new Error(`Server Error: ${res.status} ${res.statusText}`);
      }
      
      const data: ApiResponse<HistoryEntry> = await res.json();
      if (data.success && data.history) {
        setHistory(data.history);
      } else {
        console.warn('API Success False:', data.error);
        if (data.error) toast.error(`History: ${data.error}`, { id: 'fetch-error' });
      }
    } catch (e) {
      console.error('History fetch failed:', e);
      const msg = e instanceof Error 
        ? (e.name === 'AbortError' ? 'Connection Timeout' : e.message)
        : 'Unknown connection error';
      toast.error(`History Fetch Failed: ${msg}`, { id: 'fetch-error' });
    }
  }, [apiUrl]);

  const fetchProducts = useCallback(async () => {
    if (!apiUrl) return;
    
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000); // 4s timeout for catalog search

      const res = await fetch(`${apiUrl}?action=get_products`, {
        mode: 'cors',
        cache: 'no-cache',
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      if (!res.ok) {
        throw new Error(`Server Error: ${res.status}`);
      }
      
      const data = await res.json();
      if (data.success && data.products) {
        setProducts(data.products);
        localStorage.setItem('master_products', JSON.stringify(data.products));
      } else {
        throw new Error(data.error || 'Server rejected catalog query');
      }
    } catch (e) {
      console.warn('Products fetch failed:', e);
      const errorMsg = e instanceof Error 
        ? (e.name === 'AbortError' ? 'Connection Timeout' : e.message)
        : 'Unknown connection error';
      throw new Error(errorMsg);
    }
  }, [apiUrl]);

  // Sync effect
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

  // Save pending syncs to local storage
  useEffect(() => {
    localStorage.setItem('pending_inventory_syncs', JSON.stringify(pendingSyncs));
  }, [pendingSyncs]);

  const syncOfflineData = useCallback(async () => {
    // Only proceed if we're online and have items to sync, and not already syncing
    if (!isOnline || pendingSyncs.length === 0 || !apiUrl || isSyncing) return;

    setIsSyncing(true);
    setSyncProgress(0);
    
    // Only attempt items that haven't reached max retries and aren't already syncing
    const itemsToSync = pendingSyncs.filter(s => (s.attempts || 0) < 10 && s.status !== 'syncing');
    if (itemsToSync.length === 0) {
      if (pendingSyncs.length > 0) {
        toast.error('Some items reached max retries. Please check manual sync queue.', { id: 'max-retries' });
      }
      setIsSyncing(false);
      return;
    }

    const toastId = toast.loading(`Manual sync: ${itemsToSync.length} entries...`);
    
    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < itemsToSync.length; i++) {
      const syncItem = itemsToSync[i];
      
      setPendingSyncs(prev => prev.map(s => s.id === syncItem.id ? { ...s, status: 'syncing' } : s));
      
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout per item

        const res = await fetch(apiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain' },
          body: JSON.stringify({
            action: syncItem.action,
            ...syncItem.data
          }),
          signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data: ApiResponse<any> = await res.json();
        
        if (data.success) {
          setPendingSyncs(prev => prev.filter(s => s.id !== syncItem.id));
          successCount++;
        } else {
          setPendingSyncs(prev => prev.map(s => 
            s.id === syncItem.id 
              ? { ...s, status: 'failed', lastError: data.error || 'Server rejected', attempts: (s.attempts || 0) + 1 } 
              : s
          ));
          failCount++;
        }
      } catch (e) {
        console.error(`[SYNC ERROR] ${syncItem.id}:`, e);
        const errorMsg = e instanceof Error ? e.message : 'Connection timeout';
        setPendingSyncs(prev => prev.map(s => 
          s.id === syncItem.id 
            ? { ...s, status: 'failed', lastError: errorMsg, attempts: (s.attempts || 0) + 1 } 
            : s
        ));
        failCount++;
      }
      
      setSyncProgress(((i + 1) / itemsToSync.length) * 100);
    }

    setIsSyncing(false);
    setSyncProgress(0);

    if (successCount > 0) {
      toast.success(`Successfully synced ${successCount} entries!`, { id: toastId });
      if (user) fetchHistory(user);
    } else if (failCount > 0) {
      toast.error(`${failCount} items failed to sync. Review in Sync Queue.`, { id: toastId });
    } else {
      toast.dismiss(toastId);
    }
  }, [isOnline, pendingSyncs, apiUrl, isSyncing, user, fetchHistory]);

  const removePendingSync = (id: string) => {
    setPendingSyncs(prev => prev.filter(s => s.id !== id));
    toast.success('Entry removed from queue');
  };

  const retrySyncItem = async (id: string) => {
    if (!isOnline || !apiUrl) {
      toast.error('Connect to internet to retry sync');
      return;
    }

    const item = pendingSyncs.find(s => s.id === id);
    if (!item) return;

    const toastId = toast.loading('Force Retrying...');
    
    setPendingSyncs(prev => prev.map(s => s.id === id ? { ...s, status: 'syncing' } : s));

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: item.action,
          ...item.data
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data: ApiResponse<any> = await res.json();
      if (data.success) {
        setPendingSyncs(prev => prev.filter(s => s.id !== id));
        toast.success('Sync Successful!', { id: toastId });
        if (user) fetchHistory(user);
      } else {
        setPendingSyncs(prev => prev.map(s => 
          s.id === id 
            ? { ...s, lastError: data.error || 'Server rejected', attempts: (s.attempts || 0) + 1, status: 'failed' } 
            : s
        ));
        toast.error(`Sync Error: ${data.error}`, { id: toastId });
      }
    } catch (e) {
      console.error(`[RETRY ERROR] ${id}:`, e);
      setPendingSyncs(prev => prev.map(s => 
        s.id === id 
          ? { ...s, lastError: e instanceof Error ? e.message : 'Network failure', attempts: (s.attempts || 0) + 1, status: 'failed' } 
          : s
      ));
      toast.error('Sync Error: Network failure', { id: toastId });
    }
  };

  // Auto-sync, reconnect handling, and periodic background upload
  useEffect(() => {
    if (!isOnline) return;

    // Reset attempts and failed status when transitioning back online so they auto-upload
    setPendingSyncs(prev => {
      const needsReset = prev.some(s => s.status === 'failed' || (s.attempts || 0) > 0);
      if (!needsReset) return prev;
      return prev.map(s => ({ ...s, status: 'pending', attempts: 0 }));
    });

    if (pendingSyncs.length > 0) {
      syncOfflineData();
    }
  }, [isOnline, syncOfflineData]);

  // Periodic backup auto-sync timer (every 15 seconds if online and queues are pending)
  useEffect(() => {
    if (!isOnline || pendingSyncs.length === 0 || isSyncing) return;

    const hasItemsToSync = pendingSyncs.some(s => s.status !== 'syncing' && (s.attempts || 0) < 10);
    if (!hasItemsToSync) return;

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
      toast.success('API URL saved successfully!');
    } else {
      toast.error('Please enter a valid Google Script URL');
    }
  };

  useEffect(() => {
    if (user && apiUrl) {
      fetchHistory(user).catch(() => {});
      fetchProducts().catch(() => {});
    }
  }, [user, apiUrl, fetchHistory, fetchProducts]);

  const handleLogin = (username: string) => {
    setUser(username);
    localStorage.setItem('inventory_user', username);
    toast.success(`Welcome, ${username}`);
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('inventory_user');
  };

  const handleSubmitEntry = async (quantity: number, type: 'IN' | 'OUT' | 'AUDIT' = 'IN', remarks?: string, productToSubmit?: Product, autoResume?: boolean, location?: string) => {
    const product = productToSubmit || scannedProduct;
    if (!product || !user || !apiUrl) return;

    setIsSubmitting(true);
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
      location: location || selectedLocation
    };

    // Optimistic UI Update
    const tempId = crypto.randomUUID();
    const optimisticEntry: HistoryEntry = {
      id: tempId,
      date: new Date().toISOString(),
      ...entryData
    };
    setHistory(prev => [optimisticEntry, ...prev]);

    if (!isOnline) {
      const newSync: PendingSync = {
        id: crypto.randomUUID(),
        action: 'submit_entry',
        data: entryData,
        timestamp: new Date().toISOString(),
        status: 'pending',
        attempts: 0
      };
      setPendingSyncs(prev => [...prev, newSync]);
      toast.success('Saved locally (Offline)', { icon: '💾' });
      if (!productToSubmit) setScannedProduct(null);
      setIsSubmitting(false);
      return;
    }

    const toastId = quickScanMode ? undefined : toast.loading('Logging...');

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500); // Fast 3.5s timeout for low bandwidth fallback

      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: 'submit_entry',
          ...entryData
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!res.ok) throw new Error(`Server Error: ${res.status}`);

      const data: ApiResponse<any> = await res.json();
      if (data.success) {
        toast.success(`Logged ${quantity} ${product.uom}: ${product.name}`, { 
          id: toastId,
          duration: 2000,
          icon: '✅'
        });
        if (!productToSubmit) setScannedProduct(null);
        fetchHistory(user).catch(() => {});
      } else {
        // Rollback optimistic update if server explicitly returned false
        setHistory(prev => prev.filter(e => e.id !== tempId));
        toast.error(`Error: ${data.error}`, { id: toastId });
      }
    } catch (e) {
      console.warn('Submission network timeout or error, falling back to local queue:', e);
      // Keep optimistic entry & queue for auto-sync
      const newSync: PendingSync = {
        id: crypto.randomUUID(),
        action: 'submit_entry',
        data: entryData,
        timestamp: new Date().toISOString(),
        status: 'pending',
        attempts: 0
      };
      setPendingSyncs(prev => [...prev, newSync]);
      toast.success('Saved locally (Low Signal)', { id: toastId, icon: '💾' });
      if (!productToSubmit) setScannedProduct(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const [editingEntry, setEditingEntry] = useState<HistoryEntry | null>(null);

  const handleEditLast = () => {
    if (history.length === 0) return;
    setEditingEntry(history[0]);
  };

  const handleUpdateEntry = async (quantity: number, type: 'IN' | 'OUT' | 'AUDIT' = 'IN', remarks?: string, location?: string) => {
    if (!editingEntry || !user || !apiUrl) return;

    setIsSubmitting(true);
    const toastId = toast.loading('Processing update...', { id: 'edit-entry' });

    const updateData = {
      username: user,
      barcode: editingEntry.barcode,
      name: editingEntry.name,
      category: editingEntry.category,
      uom: editingEntry.uom,
      quantity,
      type,
      remarks,
      deviceInfo,
      location: location !== undefined ? location : (editingEntry.location || selectedLocation)
    };

    if (!isOnline) {
      const newSync: PendingSync = {
        id: crypto.randomUUID(),
        action: 'update_last_entry',
        data: updateData,
        timestamp: new Date().toISOString(),
        status: 'pending',
        attempts: 0
      };
      setPendingSyncs(prev => [...prev, newSync]);

      // Optimistic update for edit in local history state
      setHistory(prev => {
        if (prev.length === 0) return prev;
        const updated = [...prev];
        updated[0] = {
          ...updated[0],
          quantity,
          type,
          remarks,
          location: location !== undefined ? location : (updated[0].location || selectedLocation)
        };
        return updated;
      });

      toast.success('Edit saved offline!', { id: toastId, icon: '💾' });
      setEditingEntry(null);
      setIsSubmitting(false);
      return;
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500); // 3.5s timeout for low bandwidth

      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: 'update_last_entry',
          ...updateData
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      const data = await res.json();
      if (data.success) {
        toast.success('Entry updated successfully!', { id: toastId });
        setEditingEntry(null);
        fetchHistory(user).catch(() => {});
      } else {
        toast.error(data.error || 'Update failed', { id: toastId });
      }
    } catch (e) {
      console.warn('Update failed or timed out, caching to sync queue:', e);
      const newSync: PendingSync = {
        id: crypto.randomUUID(),
        action: 'update_last_entry',
        data: updateData,
        timestamp: new Date().toISOString(),
        status: 'pending',
        attempts: 0
      };
      setPendingSyncs(prev => [...prev, newSync]);

      // Optimistic update for edit in local history state
      setHistory(prev => {
        if (prev.length === 0) return prev;
        const updated = [...prev];
        updated[0] = {
          ...updated[0],
          quantity,
          type,
          remarks,
          location: location !== undefined ? location : (updated[0].location || selectedLocation)
        };
        return updated;
      });

      toast.success('Saved locally (Low Signal)', { id: toastId, icon: '💾' });
      setEditingEntry(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!user) return <Login onLogin={handleLogin} />;

  // Configuration Guard UI
  if (!apiUrl) {
    return (
      <div className="min-h-screen bg-natural-bg flex items-center justify-center p-6 text-center">
        <div className="max-w-sm space-y-6">
          <div className="w-20 h-20 bg-amber-100 rounded-[2.5rem] flex items-center justify-center mx-auto shadow-xl shadow-amber-200/50">
            <AlertCircle className="w-10 h-10 text-amber-600" />
          </div>
          <div className="space-y-2">
            <h1 className="text-3xl font-black text-natural-text tracking-tight">Configuration</h1>
            <p className="text-sm text-natural-muted font-medium px-4">
              Connect this app to your Google Sheet to start scanning.
            </p>
          </div>
          
          <div className="space-y-4">
            <div className="text-left space-y-2 px-4">
              <label className="text-[10px] font-black text-natural-muted uppercase tracking-[0.2em] ml-2">
                Google Sheets Web App URL
              </label>
              <input 
                type="text" 
                value={configInput}
                onChange={(e) => setConfigInput(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="w-full p-4 bg-white rounded-2xl border-2 border-natural-border focus:border-natural-accent outline-none font-medium text-xs shadow-inner transition-all hover:border-natural-muted/30"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleSaveApiUrl(configInput);
                  }
                }}
              />
            </div>

            <div className="p-5 bg-white/50 rounded-3xl border border-natural-border/50 text-left text-[11px] space-y-3 backdrop-blur-sm shadow-sm">
              <p className="font-bold uppercase tracking-wider text-natural-accent flex items-center gap-2">
                <span className="w-1.5 h-1.5 bg-natural-accent rounded-full animate-pulse" />
                Setup Help:
              </p>
              <ol className="list-decimal list-inside space-y-2 text-natural-muted font-medium">
                <li>Deploy the script in Google Apps Script as <b>"Web App"</b>.</li>
                <li>Set access to <b>"Anyone"</b> (Crucial).</li>
                <li>Paste the URL above and click <b>Check Connection</b>.</li>
              </ol>
            </div>
            
            <button 
              onClick={() => handleSaveApiUrl(configInput)}
              className="w-full py-5 bg-natural-accent text-white rounded-2.5xl font-bold uppercase tracking-widest text-sm shadow-2xl shadow-natural-accent/30 hover:scale-[1.02] active:scale-[0.98] transition-all"
            >
              Check Connection
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-natural-bg pb-24">
      <Toaster position="top-center" />
      
      {/* Header */}
      <header className="sticky top-0 z-40 bg-natural-screen/80 backdrop-blur-lg border-b border-natural-border px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-natural-accent rounded-xl shadow-sm">
            <PackageSearch className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 leading-none">
              <h1 className="font-bold text-natural-text tracking-tight">VIKRAM SCAN</h1>
              {!isOnline && <WifiOff className="w-3 h-3 text-red-500" />}
              {isOnline && <Wifi className="w-3 h-3 text-emerald-500 opacity-50" />}
            </div>
            <span className="text-[11px] text-natural-muted font-bold uppercase tracking-widest leading-none">VIKRAM SCAN PRO</span>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right hidden sm:block">
            <div className="text-[10px] text-natural-muted font-bold uppercase tracking-wider">Operator</div>
            <div className="text-sm font-bold text-natural-text">{user}</div>
          </div>
          <button 
            onClick={handleLogout}
            className="p-2 hover:bg-natural-border rounded-full text-natural-muted transition-colors"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="max-w-md mx-auto p-6 space-y-8">
        {/* Active Storage Location Selector Card */}
        <div className="bg-white border border-natural-border p-5 rounded-3xl shadow-md space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-natural-accent/10 flex items-center justify-center text-natural-accent shrink-0">
                <MapPin className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-black text-natural-muted uppercase tracking-[0.15em] leading-none">Active Station</h3>
                <p className="text-sm font-black text-natural-text mt-1 truncate">{selectedLocation}</p>
              </div>
            </div>
            
            <div className="relative shrink-0">
              <select
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
                className="appearance-none bg-natural-bg hover:bg-natural-border border border-natural-border hover:border-natural-accent text-[11px] font-black uppercase tracking-wider text-natural-text py-2 pl-4 pr-9 rounded-full cursor-pointer transition-all outline-none max-w-[150px]"
              >
                {PRESET_LOCATIONS.map(loc => (
                  <option key={loc} value={loc}>{loc}</option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-natural-muted absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
          
          <div className="flex items-center gap-2 pt-1">
            <input
              type="text"
              placeholder={
                history.length > 0
                  ? `LAST: ${history[0].barcode} @ ${history[0].location}`
                  : "ENTER CUSTOM BIN / RACK ZONE..."
              }
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="w-full text-[10px] font-bold tracking-wider uppercase p-3 bg-natural-bg border border-natural-border/60 focus:border-natural-accent rounded-xl outline-none placeholder:text-natural-muted/50 truncate"
            />
          </div>
        </div>
        {/* Enhanced Offline Sync Queue */}
        {pendingSyncs.length > 0 && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white border border-natural-border rounded-2xl overflow-hidden shadow-xl"
          >
            <div className="p-4 flex items-center justify-between bg-amber-50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-amber-100 rounded-full flex items-center justify-center">
                  {isSyncing ? (
                    <RefreshCcw className="w-5 h-5 text-amber-600 animate-spin" />
                  ) : (
                    <CloudOff className="w-5 h-5 text-amber-600" />
                  )}
                </div>
                <div>
                  <div className="text-[15px] font-black text-amber-900 leading-tight">
                    {isSyncing ? 'Cloud Sync in Progress' : 'Sync Queue Active'}
                  </div>
                  <div className="text-[11px] text-amber-700 font-bold uppercase tracking-wider flex items-center gap-2 mt-0.5">
                    {pendingSyncs.length} entries pending
                    {pendingSyncs.some(s => s.status === 'failed') && (
                      <span className="flex items-center gap-1.5 text-red-600 font-black">
                        <AlertCircle className="w-3 h-3" />
                        Errors detected
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {!isSyncing && (
                  <button
                    onClick={syncOfflineData}
                    disabled={!isOnline || pendingSyncs.every(s => (s.attempts || 0) >= 5)}
                    className="px-5 py-2.5 bg-natural-text hover:bg-black disabled:opacity-30 text-white text-[11px] font-black uppercase tracking-widest rounded-xl transition-all flex items-center gap-2 shadow-lg shadow-black/10 active:scale-95"
                  >
                    <RefreshCcw className={cn("w-3.5 h-3.5", isOnline && "animate-pulse")} />
                    Retry Cloud Sync
                  </button>
                )}
              </div>
            </div>

            {/* Sync Progress Bar */}
            {isSyncing && (
              <div className="px-4 pb-4 bg-amber-50">
                <div className="h-1.5 w-full bg-amber-100 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${syncProgress}%` }}
                    className="h-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]"
                  />
                </div>
              </div>
            )}

            {/* Expandable Management Area */}
            <div className="border-t border-natural-border/50 max-h-60 overflow-y-auto bg-natural-bg/30">
              <div className="divide-y divide-natural-border/30">
                {pendingSyncs.map((sync) => (
                  <div key={sync.id} className="p-3 bg-white/50 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-natural-bg rounded-lg flex items-center justify-center border border-natural-border/50">
                          {sync.action === 'submit_entry' ? (
                            <CloudUpload className="w-4 h-4 text-natural-muted" />
                          ) : (
                            <Edit2 className="w-4 h-4 text-natural-muted" />
                          )}
                        </div>
                        <div>
                          <div className="text-[12px] font-black text-natural-text leading-tight mb-1">
                            {sync.data.name}
                          </div>
                          <div className="text-[10px] text-natural-muted font-bold uppercase tracking-wider flex items-center gap-2">
                            {sync.data.quantity} {sync.data.uom} • {new Date(sync.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-1.5 px-1">
                        {sync.status === 'syncing' ? (
                          <div className="px-3 py-1 bg-amber-500 text-white text-[9px] font-black uppercase rounded-full flex items-center gap-1.5 shadow-sm">
                            <RotateCw className="w-2.5 h-2.5 animate-spin" />
                            SYCING
                          </div>
                        ) : sync.status === 'pending' ? (
                          <div className="px-3 py-1 bg-zinc-100 text-zinc-500 text-[9px] font-black uppercase rounded-full flex items-center gap-1.5">
                            <RotateCw className="w-2.5 h-2.5" />
                            PENDING
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <button 
                              onClick={() => retrySyncItem(sync.id)}
                              disabled={!isOnline || isSyncing}
                              className="p-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-600 rounded-xl transition-all shadow-sm active:scale-90"
                              title="Sync Now"
                            >
                              <RotateCw className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => removePendingSync(sync.id)}
                              disabled={isSyncing}
                              className="p-2.5 bg-red-50 hover:bg-red-100 text-red-500 rounded-xl transition-all shadow-sm active:scale-90"
                              title="Discard"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                    
                    {sync.status === 'failed' && (
                      <div className="px-3 py-2.5 bg-red-50/80 border border-red-100 rounded-2xl flex items-start gap-3 mt-1 shadow-sm">
                        <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
                        <div className="flex-1">
                          <p className="text-[10px] text-red-700 font-bold leading-tight uppercase tracking-tight">ERROR: {sync.lastError}</p>
                          <div className="flex items-center justify-between mt-2">
                            <p className="text-[8px] text-red-500 font-black uppercase tracking-[0.2em]">Attempt {sync.attempts}/10</p>
                            <button 
                              onClick={() => retrySyncItem(sync.id)}
                              className="text-[8px] font-black text-emerald-600 uppercase tracking-widest hover:underline"
                            >
                              Retransmit Now
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {!isOnline && (
              <div className="bg-red-600 p-2 text-center">
                <p className="text-[9px] font-black text-white uppercase tracking-widest flex items-center justify-center gap-2">
                  <WifiOff className="w-3 h-3" /> NO INTERNET DETECTED • DATA PROTECTED IN QUEUE
                </p>
              </div>
            )}
          </motion.div>
        )}
        {/* Quick Log Toolbar */}
        <div className="bg-white border text-natural-text border-natural-border p-5 rounded-[2rem] shadow-md space-y-4 animate-in fade-in duration-300">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-black text-natural-muted uppercase tracking-[0.2em]">
                Logging Settings
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button 
                onClick={() => setQuickScanMode(!quickScanMode)}
                className={cn(
                  "flex items-center gap-2.5 px-4 py-2 rounded-full border transition-all active:scale-95",
                  quickScanMode 
                    ? "bg-natural-accent border-natural-accent text-white shadow-lg shadow-natural-accent/20" 
                    : "bg-white border-natural-border text-natural-muted hover:border-natural-accent"
                )}
              >
                <div className={cn(
                  "w-3.5 h-3.5 rounded-full flex items-center justify-center border",
                  quickScanMode ? "bg-white border-white" : "border-natural-muted"
                )}>
                  {quickScanMode && <Check className="w-2.5 h-2.5 text-natural-accent" />}
                </div>
                <span className="text-[10px] font-black uppercase tracking-[0.1em]">Quick Mode</span>
              </button>

              {quickScanMode && (
                <div className="flex bg-white rounded-full border border-natural-border p-1 shadow-sm">
                  <button 
                    onClick={() => setQuickScanType('IN')}
                    className={cn(
                      "px-3 py-1 text-[8px] font-black uppercase rounded-full transition-all",
                      quickScanType === 'IN' ? "bg-emerald-500 text-white" : "text-natural-muted hover:text-emerald-600"
                    )}
                  >
                    Put
                  </button>
                  <button 
                    onClick={() => setQuickScanType('OUT')}
                    className={cn(
                      "px-3 py-1 text-[8px] font-black uppercase rounded-full transition-all",
                      quickScanType === 'OUT' ? "bg-red-500 text-white" : "text-natural-muted hover:text-red-600"
                    )}
                  >
                    Take
                  </button>
                  <button 
                    onClick={() => setQuickScanType('AUDIT')}
                    className={cn(
                      "px-3 py-1 text-[8px] font-black uppercase rounded-full transition-all",
                      quickScanType === 'AUDIT' ? "bg-blue-500 text-white" : "text-natural-muted hover:text-blue-600"
                    )}
                  >
                    Audit
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Product Catalog Quick-Selector Dropdown */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white border text-natural-text border-natural-border p-5 rounded-[2rem] shadow-md space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-natural-accent/10 flex items-center justify-center text-natural-accent shrink-0">
                <PackageSearch className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-black text-natural-muted uppercase tracking-[0.15em] leading-none">Catalog Directory</h3>
                <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider mt-1 truncate">
                  {products.length === 0 ? 'Empty Directory (Please Sync)' : 'Sheet Directory Enabled'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  toast.promise(fetchProducts(), {
                    loading: 'Reloading catalog...',
                    success: 'Catalog refreshed!',
                    error: 'Catalog refresh failed'
                  });
                }}
                className="px-2.5 py-1.5 hover:bg-natural-bg text-[9px] font-black uppercase text-natural-muted tracking-wide rounded-xl border border-natural-border transition-all flex items-center gap-1 bg-white"
                title="Force Sync Catalog"
              >
                <RefreshCcw className="w-2.5 h-2.5" />
                Sync
              </button>
            </div>
          </div>

          {/* Custom Interactive Dropdown / Search Combobox */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setItemDropdownOpen(!itemDropdownOpen)}
              className="w-full p-4 bg-zinc-50 border border-natural-border hover:border-natural-accent rounded-2xl flex items-center justify-between text-left transition-all group"
            >
              <div className="truncate">
                <span className="text-[10px] font-black text-natural-muted uppercase tracking-[0.15em] block leading-none mb-1">Select Item</span>
                <span className="text-[11px] font-bold text-natural-text uppercase tracking-wider">
                  Browse directory list...
                </span>
              </div>
              <ChevronDown className={cn("w-4 h-4 text-natural-muted group-hover:text-natural-accent transition-transform", itemDropdownOpen && "rotate-180")} />
            </button>

            <AnimatePresence>
              {itemDropdownOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 5 }}
                  className="absolute left-0 right-0 mt-2 p-3 bg-white border-2 border-natural-border rounded-2.5xl shadow-2xl z-20 space-y-2"
                >
                  {/* Inner filter box */}
                  <div className="relative">
                    <input
                      type="text"
                      autoFocus
                      value={itemSearch}
                      onChange={(e) => setItemSearch(e.target.value)}
                      placeholder={
                        history.length > 0
                          ? `LAST ENTRY: ${history[0].name.toUpperCase()} (${history[0].type} ${history[0].quantity})`
                          : "Search name, code, category..."
                      }
                      className="w-full p-3 pl-9 bg-zinc-50 border border-natural-border/70 rounded-xl outline-none focus:border-natural-accent font-bold text-[10px] uppercase tracking-wider text-natural-text placeholder:text-zinc-400 truncate"
                    />
                    <PackageSearch className="w-4 h-4 text-natural-muted absolute left-3 top-1/2 -translate-y-1/2" />
                    {itemSearch && (
                      <button
                        type="button"
                        onClick={() => setItemSearch('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-black font-black text-[10px]"
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  {/* Filtered Scrollable Row Items */}
                  <div className="max-h-48 overflow-y-auto divide-y divide-zinc-100 rounded-xl border border-zinc-100 bg-white">
                    {products.filter(p => {
                      const term = itemSearch.toLowerCase();
                      return (
                        p.name.toLowerCase().includes(term) ||
                        p.barcode.toLowerCase().includes(term) ||
                        p.category.toLowerCase().includes(term)
                      );
                    }).length === 0 ? (
                      <div className="p-4 text-center text-[10px] font-bold text-natural-muted uppercase tracking-wider">
                        No matching catalog items found
                      </div>
                    ) : (
                      products.filter(p => {
                        const term = itemSearch.toLowerCase();
                        return (
                          p.name.toLowerCase().includes(term) ||
                          p.barcode.toLowerCase().includes(term) ||
                          p.category.toLowerCase().includes(term)
                        );
                      }).map((prod) => (
                        <button
                          key={prod.barcode}
                          type="button"
                          onClick={() => {
                            if (quickScanMode) {
                              handleSubmitEntry(1, quickScanType, undefined, prod);
                            } else {
                              setScannedProduct(prod);
                            }
                            setItemDropdownOpen(false);
                            setItemSearch('');
                          }}
                          className="w-full p-3 text-left hover:bg-zinc-50/70 transition-colors flex items-center justify-between gap-4"
                        >
                          <div className="min-w-0">
                            <p className="text-[11px] font-black text-natural-text uppercase tracking-wide truncate">{prod.name}</p>
                            <p className="text-[9px] text-zinc-400 font-bold mt-0.5 tracking-wider uppercase">
                              {prod.barcode} • <span className="text-natural-accent">{prod.category}</span>
                            </p>
                          </div>
                          <span className="px-2 py-0.5 bg-zinc-100 text-[8px] font-black text-zinc-500 rounded uppercase shrink-0">
                            {prod.uom}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>

        {/* History Section */}
        <HistoryList entries={history} onEditLast={handleEditLast} />
      </main>

      {/* Entry Form Modal (Scanning) */}
      <AnimatePresence>
        {scannedProduct && (
          <InventoryForm 
            product={scannedProduct} 
            isSubmitting={isSubmitting}
            initialLocation={selectedLocation}
            presetLocations={PRESET_LOCATIONS}
            onSubmit={(qty, type, remarks, location) => handleSubmitEntry(qty, type, remarks, undefined, false, location)}
            onCancel={() => setScannedProduct(null)}
          />
        )}
      </AnimatePresence>

      {/* Entry Form Modal (Editing) */}
      <AnimatePresence>
        {editingEntry && (
          <InventoryForm 
            product={{
              barcode: editingEntry.barcode,
              name: editingEntry.name,
              category: editingEntry.category,
              uom: editingEntry.uom
            }} 
            initialQuantity={editingEntry.quantity}
            initialType={editingEntry.type}
            initialRemarks={editingEntry.remarks}
            initialLocation={editingEntry.location || selectedLocation}
            presetLocations={PRESET_LOCATIONS}
            isSubmitting={isSubmitting}
            onSubmit={(qty, type, remarks, location) => handleUpdateEntry(qty, type, remarks, location)}
            onCancel={() => setEditingEntry(null)}
            title="Update Entry"
          />
        )}
      </AnimatePresence>

      {/* Bottom Nav Hint (for mobile) */}
      <div className="fixed bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-zinc-50 dark:from-black via-zinc-50/50 dark:via-black/50 to-transparent pointer-events-none">
        <div className="max-w-md mx-auto h-1 w-24 bg-zinc-300 dark:bg-zinc-700 rounded-full pointer-events-auto" />
      </div>
    </div>
  );
}
