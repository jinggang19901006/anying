export interface User {
  id: string;
  phone: string;
  username?: string;
  role: 'admin' | 'user';
  status: 'unactivated' | 'activated' | 'frozen';
  level?: number;
  invite_code: string;
  inviter_id?: string;
  placement_parent_id?: string;
  placement_position?: 'A' | 'B' | 'C';
  points_balance: number;
  direct_referrals?: number;
  upgrade_eligible?: boolean;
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
  description?: string;
  detail_images?: string[];
  total_amount: number;
  original_amount?: number;
  stock?: number | null;
  sold_count?: number;
  type: 'activation' | 'general';
  split_mode?: 'fixed' | 'ratio';
  merchant_amount?: number;
  superior_amount?: number;
  merchant_ratio?: number;
  superior_ratio?: number;
  rebate_ratio?: number;
  merchant_qr?: string;
  tags?: string[];
  sort_order?: number;
  is_pinned?: boolean;
  is_active: boolean;
  created_at?: string;
}

export interface Order {
  id: string;
  order_no?: string;
  user_id: string;
  product_id: string;
  status: 'pending' | 'paid' | 'shipped' | 'completed' | 'cancelled';
  amount: number;
  transfer_proof?: string;
  reject_reason?: string;
  merchant_amount?: number;
  superior_amount?: number;
  rebate_points?: number;
  payee_user_id?: string;
  payee_type?: string;
  from_level?: number;
  to_level?: number;
  tracking_info?: string;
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
  token?: string | null;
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

export interface PosterTemplateElement {
  id: string;
  type: 'text' | 'image' | 'qrcode';
  x: number;
  y: number;
  width?: number;
  height?: number;
  content?: string;
  fontSize?: number;
  fontColor?: string;
  fontWeight?: 'normal' | 'bold';
  textAlign?: 'left' | 'center' | 'right';
  isDynamic?: boolean;
  dynamicField?: 'username' | 'userid' | 'invitecode' | 'qrcode';
}

export interface PosterTemplate {
  id: string;
  name: string;
  background_image: string;
  width: number;
  height: number;
  is_active: boolean;
  sort_order: number;
  elements: PosterTemplateElement[];
  created_at?: string;
  updated_at?: string;
}
