export interface Product {
  barcode: string;
  name: string;
  category: string;
  uom: string;
  pcsPerBox?: number;
}

export interface HistoryEntry {
  id: string;
  date: string;
  barcode: string;
  name: string;
  category: string;
  quantity: number;
  uom: string;
  type: 'IN' | 'OUT' | 'AUDIT';
  remarks?: string;
  deviceInfo?: string;
  location?: string;
  username?: string;
}

export interface PendingSync {
  id: string;
  action: 'submit_entry' | 'update_last_entry';
  data: {
    id?: string;
    username: string;
    barcode: string;
    name: string;
    category: string;
    quantity: number;
    uom: string;
    type: 'IN' | 'OUT' | 'AUDIT';
    remarks?: string;
    deviceInfo?: string;
    location?: string;
  };
  timestamp: string;
  attempts?: number;
  lastError?: string;
  status?: 'pending' | 'syncing' | 'failed';
}

export interface ApiResponse<T> {
  success: boolean;
  id?: string;
  product?: T;
  history?: T[];
  totalRows?: number;
  supportsAllHistory?: boolean;
  serverTime?: string;
  error?: string;
}
