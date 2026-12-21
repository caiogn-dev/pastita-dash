import api from './api';
import { PaginatedResponse } from '../types';

export interface Coupon {
  id: string;
  store?: string | null;
  store_name?: string | null;
  code: string;
  description: string;
  /** `free_delivery` zera o frete e não desconta do subtotal (roleta, 11/12). */
  discount_type: 'percentage' | 'fixed' | 'free_delivery';
  discount_value: number;
  min_purchase: number;
  max_discount: number | null;
  usage_limit: number | null;
  usage_limit_per_user: number | null;
  /** Parceria: quem divulga o cupom e recebe comissão de cada venda dele. */
  parceiro_phone: string;
  /** % da venda para o parceiro. Vazio = a taxa de indicação da loja. */
  parceiro_percent: string;
  used_count: number;
  is_active: boolean;
  is_valid_now: boolean;
  first_order_only: boolean;
  applicable_categories: string[];
  applicable_products: string[];
  valid_from: string;
  valid_until: string;
  created_at: string;
  updated_at: string;
  is_featured?: boolean;
}

export interface CreateCoupon {
  store?: string | null;
  code: string;
  description?: string;
  discount_type: 'percentage' | 'fixed' | 'free_delivery';
  discount_value: number;
  min_purchase?: number;
  max_discount?: number | null;
  usage_limit?: number | null;
  usage_limit_per_user?: number | null;
  /** Parceria: quem divulga o cupom e recebe comissão de cada venda dele. */
  parceiro_phone?: string;
  /** % da venda para o parceiro. Vazio = a taxa de indicação da loja. */
  parceiro_percent?: string;
  first_order_only?: boolean;
  applicable_categories?: string[];
  is_active?: boolean;
  valid_from: string;
  valid_until: string;
  is_featured?: boolean;
}

export interface UpdateCoupon {
  store?: string | null;
  code?: string;
  description?: string;
  discount_type?: 'percentage' | 'fixed' | 'free_delivery';
  discount_value?: number;
  min_purchase?: number;
  max_discount?: number | null;
  usage_limit?: number | null;
  usage_limit_per_user?: number | null;
  /** Parceria: quem divulga o cupom e recebe comissão de cada venda dele. */
  parceiro_phone?: string;
  /** % da venda para o parceiro. Vazio = a taxa de indicação da loja. */
  parceiro_percent?: string;
  first_order_only?: boolean;
  applicable_categories?: string[];
  is_active?: boolean;
  valid_from?: string;
  valid_until?: string;
  is_featured?: boolean;
}

export interface CouponStats {
  total: number;
  active: number;
  inactive: number;
  expired: number;
  total_usage: number;
}

export interface CouponFilters {
  store?: string;
  is_active?: boolean;
  /** true: só cupons com validade vencida. */
  expired?: boolean;
  discount_type?: 'percentage' | 'fixed' | 'free_delivery';
  search?: string;
  page?: number;
  page_size?: number;
}

class CouponsService {
  // ATUALIZADO: Usando /commerce/coupons em vez de /stores/coupons
  private baseUrl = '/stores/coupons';

  async getCoupons(filters?: CouponFilters): Promise<PaginatedResponse<Coupon>> {
    const params = new URLSearchParams();
    
    // Store filter - critical for multi-store support
    if (filters?.store) {
      params.append('store', filters.store);
    }
    if (filters?.is_active !== undefined) {
      params.append('is_active', String(filters.is_active));
    }
    if (filters?.expired) {
      params.append('expired', 'true');
    }
    if (filters?.discount_type) {
      params.append('discount_type', filters.discount_type);
    }
    if (filters?.search) {
      params.append('search', filters.search);
    }
    if (filters?.page) {
      params.append('page', String(filters.page));
    }
    if (filters?.page_size) {
      params.append('page_size', String(filters.page_size));
    }

    const queryString = params.toString();
    const url = queryString ? `${this.baseUrl}/?${queryString}` : `${this.baseUrl}/`;
    
    const response = await api.get<PaginatedResponse<Coupon>>(url);
    return response.data;
  }

  async getCoupon(id: string): Promise<Coupon> {
    const response = await api.get<Coupon>(`${this.baseUrl}/${id}/`);
    return response.data;
  }

  async createCoupon(data: CreateCoupon): Promise<Coupon> {
    const response = await api.post<Coupon>(`${this.baseUrl}/`, data);
    return response.data;
  }

  async updateCoupon(id: string, data: UpdateCoupon): Promise<Coupon> {
    const response = await api.patch<Coupon>(`${this.baseUrl}/${id}/`, data);
    return response.data;
  }

  async deleteCoupon(id: string): Promise<void> {
    await api.delete(`${this.baseUrl}/${id}/`);
  }

  async toggleActive(id: string): Promise<Coupon> {
    const response = await api.post<Coupon>(`${this.baseUrl}/${id}/toggle_active/`);
    return response.data;
  }

  async getStats(storeId?: string): Promise<CouponStats> {
    const params = new URLSearchParams();
    if (storeId) {
      params.append('store', storeId);
    }
    const queryString = params.toString();
    const url = queryString ? `${this.baseUrl}/stats/?${queryString}` : `${this.baseUrl}/stats/`;
    const response = await api.get<CouponStats>(url);
    return response.data;
  }
}

export const couponsService = new CouponsService();
export default couponsService;
