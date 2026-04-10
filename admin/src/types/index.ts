export interface User {
  id: string;
  phone: string;
  username?: string;
  role: 'admin' | 'user';
  status: 'unactivated' | 'activated' | 'frozen';
  invite_code: string;
  inviter_id?: string;
  points_balance: number;
  a_node?: string;
  b_node?: string;
  c_node?: string;
  wechat_qr?: string;
  alipay_qr?: string;
  created_at?: string;
}

export interface Product {
  id: string;
  name: string;
  image?: string;
  total_amount: number;
  type: 'activation' | 'general';
  split_mode?: 'fixed' | 'ratio';
  merchant_amount?: number;
  superior_amount?: number;
  merchant_ratio?: number;
  superior_ratio?: number;
  rebate_ratio?: number;
  merchant_qr?: string;
  is_active: boolean;
  created_at?: string;
}

export interface Order {
  id: string;
  user_id: string;
  product_id: string;
  status: 'pending' | 'paid' | 'shipped' | 'completed' | 'cancelled';
  transfer_screenshot?: string;
  total_amount: number;
  merchant_amount?: number;
  superior_amount?: number;
  created_at?: string;
  user?: User;
  product?: Product;
}

export interface Banner {
  id: string;
  title: string;
  image_url: string;
  link_url?: string;
  sort_order: number;
  is_active: boolean;
}

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  user?: User;
  banners?: Banner[];
}

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface AuthState {
  isAuthenticated: boolean;
  user: User | null;
  token: string | null;
}
