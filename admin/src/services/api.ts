import axios, { type AxiosError, type AxiosInstance, type AxiosResponse } from 'axios';
import type { User, Product, Order, ApiResponse, LoginCredentials, PosterTemplate } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

class ApiService {
  private api: AxiosInstance;

  constructor() {
    this.api = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.api.interceptors.request.use((config) => {
      const token = localStorage.getItem('adminToken');
      if (token) {
        config.headers = config.headers || {};
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });

    this.api.interceptors.response.use(
      (response: AxiosResponse) => response,
      (error: AxiosError) => {
        const data: any = error.response?.data;
        const msg = data?.error || data?.message || (error.message || '请求失败');
        return Promise.reject(new Error(String(msg)));
      }
    );
  }

  async adminLogin(credentials: LoginCredentials): Promise<ApiResponse> {
    const response = await this.api.post('/auth/admin/login', credentials);
    return response.data;
  }

  async getUsers(): Promise<{ users: User[] }> {
    const response = await this.api.get('/users');
    return response.data;
  }

  async getUser(id: string): Promise<{ user: User }> {
    const response = await this.api.get(`/users/${id}`);
    return response.data;
  }

  async updateUser(id: string, data: Partial<User>): Promise<ApiResponse> {
    const response = await this.api.put(`/users/${id}`, data);
    return response.data;
  }

  async adminResetUserPassword(userId: string, new_password: string): Promise<ApiResponse> {
    const response = await this.api.put(`/admin/users/${userId}/password`, { new_password });
    return response.data;
  }

  async adminDeleteUser(userId: string): Promise<ApiResponse> {
    const response = await this.api.delete(`/admin/users/${userId}`);
    return response.data;
  }

  async adminUpdateUserPoints(userId: string, points_balance: number): Promise<{ success: boolean; points_balance: number }> {
    const response = await this.api.put(`/admin/users/${userId}/points`, { points_balance });
    return response.data;
  }

  async createUser(data: { phone: string; username?: string | null; password: string; role?: 'user' | 'admin'; status?: 'unactivated' | 'activated' | 'frozen'; invite_code?: string | null }): Promise<ApiResponse> {
    const response = await this.api.post('/users', data);
    return response.data;
  }

  async getProducts(showAll = false): Promise<{ products: Product[] }> {
    const response = await this.api.get('/products', { params: { show_all: showAll } });
    return response.data;
  }

  async getProduct(id: string): Promise<{ product: Product }> {
    const response = await this.api.get(`/products/${id}`);
    return response.data;
  }

  async createProduct(data: Partial<Product>): Promise<{ product: Product }> {
    const response = await this.api.post('/products', data);
    return response.data;
  }

  async updateProduct(id: string, data: Partial<Product>): Promise<{ product: Product }> {
    const response = await this.api.put(`/products/${id}`, data);
    return response.data;
  }

  async deleteProduct(id: string): Promise<ApiResponse> {
    const response = await this.api.delete(`/products/${id}`);
    return response.data;
  }

  async uploadFile(file: File, prefix = 'products'): Promise<{ url: string }> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('prefix', prefix);
    const response = await this.api.post('/files/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  }

  async getOrders(params?: Record<string, any>): Promise<{ orders: Order[] }> {
    const response = await this.api.get('/orders', { params });
    return response.data;
  }

  async getOrder(id: string): Promise<{ order: Order }> {
    const response = await this.api.get(`/orders/${id}`);
    return response.data;
  }

  async updateOrderStatus(id: string, data: Partial<Pick<Order, 'status' | 'transfer_proof' | 'tracking_info' | 'reject_reason'>>): Promise<ApiResponse> {
    const response = await this.api.put(`/orders/${id}/status`, data);
    return response.data;
  }

  async deleteOrder(id: string): Promise<ApiResponse> {
    const response = await this.api.delete(`/orders/${id}`);
    return response.data;
  }

  async getBanners(showAll = false): Promise<{ banners: any[] }> {
    const response = await this.api.get('/banners', { params: { show_all: showAll } });
    return response.data;
  }

  async createBanner(data: { title?: string | null; image_url: string; link_url?: string | null; sort_order?: number; is_active?: boolean }): Promise<ApiResponse> {
    const response = await this.api.post('/banners', data);
    return response.data;
  }

  async updateBanner(id: string, data: { title?: string | null; image_url?: string; link_url?: string | null; sort_order?: number; is_active?: boolean }): Promise<ApiResponse> {
    const response = await this.api.put(`/banners/${id}`, data);
    return response.data;
  }

  async deleteBanner(id: string): Promise<ApiResponse> {
    const response = await this.api.delete(`/banners/${id}`);
    return response.data;
  }

  async getPosterTemplates(): Promise<{ templates: PosterTemplate[] }> {
    const response = await this.api.get('/poster-templates');
    return response.data;
  }

  async getActivePosterTemplates(): Promise<{ templates: PosterTemplate[] }> {
    const response = await this.api.get('/poster-templates/active');
    return response.data;
  }

  async getPosterTemplate(id: string): Promise<{ template: PosterTemplate }> {
    const response = await this.api.get(`/poster-templates/${id}`);
    return response.data;
  }

  async createPosterTemplate(data: Partial<PosterTemplate>): Promise<{ template: PosterTemplate }> {
    const response = await this.api.post('/poster-templates', data);
    return response.data;
  }

  async updatePosterTemplate(id: string, data: Partial<PosterTemplate>): Promise<ApiResponse> {
    const response = await this.api.put(`/poster-templates/${id}`, data);
    return response.data;
  }

  async deletePosterTemplate(id: string): Promise<ApiResponse> {
    const response = await this.api.delete(`/poster-templates/${id}`);
    return response.data;
  }

  async getPointSettings(): Promise<{ exchange_rate: number }> {
    const response = await this.api.get('/points/settings');
    return response.data;
  }

  async updatePointSettings(exchange_rate: number): Promise<ApiResponse> {
    const response = await this.api.put('/points/settings', { exchange_rate });
    return response.data;
  }

  async getWithdrawals(status?: string): Promise<{ withdrawals: any[] }> {
    const response = await this.api.get('/points/withdrawals', { params: status ? { status } : undefined });
    return response.data;
  }

  async approveWithdrawal(id: string): Promise<ApiResponse> {
    const response = await this.api.put(`/points/withdrawals/${id}/approve`);
    return response.data;
  }

  async rejectWithdrawal(id: string, reject_reason: string): Promise<ApiResponse> {
    const response = await this.api.put(`/points/withdrawals/${id}/reject`, { reject_reason });
    return response.data;
  }

  async getStatisticsOverview(): Promise<any> {
    const response = await this.api.get('/statistics/overview');
    return response.data;
  }

  async getStatisticsSales(params?: Record<string, any>): Promise<any> {
    const response = await this.api.get('/statistics/sales', { params });
    return response.data;
  }

  async getOrderTrend(days = 14): Promise<{ days: string[]; counts: number[]; amounts: number[] }> {
    const response = await this.api.get('/statistics/order-trend', { params: { days } });
    return response.data;
  }

  async getUserTrend(days = 14): Promise<{ days: string[]; counts: number[] }> {
    const response = await this.api.get('/statistics/user-trend', { params: { days } });
    return response.data;
  }

  async getStatisticsReceipts(params?: Record<string, any>): Promise<any> {
    const response = await this.api.get('/statistics/receipts', { params });
    return response.data;
  }

  async getMerchantQr(): Promise<{ merchant_qr: string | null }> {
    const response = await this.api.get('/system/merchant-qr');
    return response.data;
  }

  async updateMerchantQr(merchant_qr: string): Promise<ApiResponse> {
    const response = await this.api.put('/system/merchant-qr', { merchant_qr });
    return response.data;
  }

  async updateUserPaymentCodes(userId: string, data: { wechat_qr?: string | null; alipay_qr?: string | null }): Promise<ApiResponse> {
    const response = await this.api.put(`/users/${userId}/payment-codes`, data);
    return response.data;
  }

  async getDefaultRewardUser(): Promise<{ default_reward_user_id: string | null; user: any | null }> {
    const response = await this.api.get('/system/default-reward-user');
    return response.data;
  }

  async updateDefaultRewardUser(default_reward_user_id: string): Promise<ApiResponse> {
    const response = await this.api.put('/system/default-reward-user', { default_reward_user_id });
    return response.data;
  }

  async getNetworkRoots(): Promise<{ roots: any[] }> {
    const response = await this.api.get('/network/roots');
    return response.data;
  }

  async getNetworkLayerStats(rootId: string, status?: string): Promise<{ levels: any[] }> {
    const response = await this.api.get('/network/layer-stats', { params: { root_id: rootId, status } });
    return response.data;
  }

  async getPlacementLogs(userId: string): Promise<{ logs: any[] }> {
    const response = await this.api.get('/network/placement-logs', { params: { user_id: userId } });
    return response.data;
  }

  async getNetworkFullTree(maxDepth = 7): Promise<any> {
    const response = await this.api.get('/network/full-tree', { params: { max_depth: maxDepth } });
    return response.data;
  }

  async reassignUser(data: {
    user_id: string;
    inviter_id?: string | null;
    placement_parent_id?: string | null;
    placement_position?: 'A' | 'B' | 'C' | null;
    replace_occupied?: boolean;
  }): Promise<any> {
    const response = await this.api.post('/network/reassign', data);
    return response.data;
  }
}

export const apiService = new ApiService();
