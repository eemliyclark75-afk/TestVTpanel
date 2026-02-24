export interface Reseller {
  username: string;
  password: string;
  data_limit: number; // GB
  expire_days: number | null;
  created_at: number;
}

export interface User {
  username: string;
  status: 'active' | 'disabled' | 'expired' | 'on_hold';
  used_traffic: number;
  data_limit: number | null;
  expire: number | null;
  on_hold_expire_duration?: number;
  subscription_url?: string;
  note?: string;
}

export interface SystemStats {
  users_active: number;
  mem_used: number;
  mem_total: number;
}

export interface AuthState {
  token: string;
  baseUrl: string;
  username: string;
  role: 'admin' | 'reseller';
  resellerData?: Reseller;
}
