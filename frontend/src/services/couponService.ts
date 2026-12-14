import { API_BASE_URL } from '@/config/api';
import { supabase } from '@/lib/supabase';

export interface CouponItem {
  id: string;
  code: string;
  description?: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  maxDiscountAmount?: number | null;
  minPurchaseAmount?: number | null;
  applicableCourses?: string[] | null;
  startDate?: string | null;
  endDate?: string | null;
  totalUsageLimit?: number | null;
  perUserLimit?: number | null;
  totalUsed: number;
  isActive: boolean;
  isArchived: boolean;
  version: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CouponUsageItem {
  id: string;
  couponId: string;
  couponCode: string;
  orderId: string;
  paymentId: string;
  userId: string;
  userEmail?: string;
  courseId: string;
  courseTitle?: string;
  originalPrice: number;
  discountAmount: number;
  finalPrice: number;
  usedAt: string;
}

export interface ValidateCouponParams {
  couponCode: string;
  courseId: string;
  coursePrice?: number;
}

export interface CouponValidationResponse {
  success: boolean;
  valid: boolean;
  code?: string;
  couponId?: string;
  discountType?: 'percentage' | 'fixed';
  discountValue?: number;
  originalPrice?: number;
  discountAmount?: number;
  finalPrice?: number;
  message?: string;
  error?: string;
  data?: any;
}

export interface CreateCouponPayload {
  code: string;
  description?: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  maxDiscountAmount?: number | null;
  minPurchaseAmount?: number | null;
  applicableCourses?: string[] | null;
  startDate?: string | null;
  endDate?: string | null;
  totalUsageLimit?: number | null;
  perUserLimit?: number | null;
  isActive?: boolean;
}

export interface UpdateCouponPayload extends Partial<CreateCouponPayload> {
  expectedRevision?: number;
}

class CouponService {
  /**
   * Public / Student: Validate a coupon code for a specific course
   */
  async validateCoupon(
    params: ValidateCouponParams,
    token?: string,
    userId?: string
  ): Promise<CouponValidationResponse> {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      } else if (userId) {
        headers['x-user-id'] = userId;
      }

      const res = await fetch(`${API_BASE_URL}/coupons/validate`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          couponCode: params.couponCode.trim().toUpperCase(),
          courseId: params.courseId,
          coursePrice: params.coursePrice,
        }),
      });

      const data = await res.json();
      if (data?.success || data?.valid) return data;
    } catch (err: any) {
      console.warn('[CouponService] Backend validateCoupon unavailable, checking Supabase:', err?.message);
    }

    // Supabase public.coupons fallback validation
    try {
      if (supabase) {
        const code = params.couponCode.trim().toUpperCase();
        const { data: row, error } = await supabase
          .from('coupons')
          .select('*')
          .ilike('code', code)
          .maybeSingle();

        if (!error && row && row.is_active !== false && row.is_archived !== true) {
          const coursePrice = Number(params.coursePrice ?? 0);
          if (row.expires_at && new Date(row.expires_at).getTime() < Date.now()) {
            return { success: false, valid: false, message: 'This coupon has expired' };
          }
          if (row.max_uses && (row.used_count || 0) >= row.max_uses) {
            return { success: false, valid: false, message: 'Coupon usage limit reached' };
          }
          if (row.min_purchase_amount && coursePrice < Number(row.min_purchase_amount)) {
            return { success: false, valid: false, message: `Minimum purchase of ₹${row.min_purchase_amount} required` };
          }
          const isPercent = String(row.discount_type || '').toLowerCase() === 'percentage';
          let discountAmount = isPercent
            ? Math.round((coursePrice * Number(row.discount_value || 0)) / 100)
            : Math.round(Number(row.discount_value || 0));
          if (row.max_discount_amount && discountAmount > Number(row.max_discount_amount)) {
            discountAmount = Number(row.max_discount_amount);
          }
          discountAmount = Math.min(discountAmount, coursePrice);
          const finalPrice = Math.max(0, coursePrice - discountAmount);
          return {
            success: true,
            valid: true,
            couponId: row.id,
            discountType: isPercent ? 'percentage' : 'fixed',
            discountValue: Number(row.discount_value || 0),
            discountAmount,
            originalPrice: coursePrice,
            finalPrice,
            message: 'Coupon applied!',
          };
        }
      }
    } catch (sbErr) {
      console.warn('[CouponService] Supabase validateCoupon notice:', sbErr);
    }

    return {
      success: false,
      valid: false,
      error: 'Invalid or inactive coupon code',
      message: 'Invalid or inactive coupon code',
    };
  }

  private mapDbCoupon(row: any): CouponItem {
    const rawType = String(row.discount_type || 'percentage').toLowerCase();
    return {
      id: row.id,
      code: row.code,
      description: row.description || '',
      discountType: rawType === 'percentage' ? 'percentage' : 'fixed',
      discountValue: Number(row.discount_value || 0),
      maxDiscountAmount: row.max_discount_amount != null ? Number(row.max_discount_amount) : null,
      minPurchaseAmount: Number(row.min_purchase_amount || 0),
      applicableCourses: Array.isArray(row.applicable_courses) ? row.applicable_courses : [],
      totalUsageLimit: row.max_uses != null ? Number(row.max_uses) : 500,
      totalUsed: Number(row.used_count || 0),
      perUserLimit: 1,
      isActive: row.is_active !== false,
      isArchived: Boolean(row.is_archived),
      startDate: row.created_at || null,
      endDate: row.expires_at || null,
      version: Number(row.version || 1),
      createdAt: row.created_at || new Date().toISOString(),
      updatedAt: row.updated_at || new Date().toISOString(),
    } as CouponItem;
  }

  /**
   * Admin: List coupons with search and active filters
   */
  async listCoupons(
    params: { search?: string; isActive?: boolean; includeArchived?: boolean } = {},
    token?: string
  ): Promise<{ success: boolean; data: CouponItem[]; count: number; error?: string }> {
    try {
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const query = new URLSearchParams();
      if (params.search) query.append('search', params.search);
      if (params.isActive !== undefined) query.append('isActive', String(params.isActive));
      if (params.includeArchived) query.append('includeArchived', 'true');

      const res = await fetch(`${API_BASE_URL}/coupons?${query.toString()}`, { headers });
      const data = await res.json();

      if (data.success && data.data) {
        return {
          success: true,
          data: data.data.coupons || [],
          count: data.data.count || 0,
        };
      }
    } catch {}

    // Supabase public.coupons source
    try {
      if (supabase) {
        let q = supabase.from('coupons').select('*').order('created_at', { ascending: false });
        if (!params.includeArchived) {
          q = q.or('is_archived.is.null,is_archived.eq.false');
        }
        if (params.isActive !== undefined) {
          q = q.eq('is_active', params.isActive);
        }
        if (params.search) {
          q = q.ilike('code', `%${params.search}%`);
        }
        const { data: rows, error } = await q;
        if (!error && Array.isArray(rows)) {
          const mapped = rows.map((r) => this.mapDbCoupon(r));
          return { success: true, data: mapped, count: mapped.length };
        }
      }
    } catch (err: any) {
      console.error('[CouponService] Supabase listCoupons error:', err);
      return { success: false, data: [], count: 0, error: err?.message };
    }
    return { success: true, data: [], count: 0 };
  }

  /**
   * Admin: Create a new coupon
   */
  async createCoupon(
    payload: CreateCouponPayload,
    token?: string
  ): Promise<{ success: boolean; data?: CouponItem; error?: string; message?: string }> {
    const dbRow = {
      id: `cpn_${Date.now().toString(36)}`,
      code: payload.code.trim().toUpperCase(),
      description: payload.description || '',
      discount_type: payload.discountType === 'fixed' ? 'fixed' : 'percentage',
      discount_value: payload.discountValue,
      max_discount_amount: payload.maxDiscountAmount ?? null,
      min_purchase_amount: payload.minPurchaseAmount ?? 0,
      applicable_courses: payload.applicableCourses || [],
      max_uses: payload.totalUsageLimit ?? 500,
      used_count: 0,
      is_active: payload.isActive !== false,
      is_archived: false,
      active: payload.isActive !== false,
      expires_at: payload.endDate || null,
      version: 1,
      updated_at: new Date().toISOString(),
    };

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(`${API_BASE_URL}/coupons`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data?.success && data?.data) {
        if (supabase) {
          await supabase.from('coupons').upsert({ ...dbRow, id: data.data.id || dbRow.id }, { onConflict: 'code' });
        }
        return data;
      }
    } catch {}

    try {
      if (supabase) {
        const { data: inserted, error } = await supabase.from('coupons').insert(dbRow).select('*').single();
        if (error) return { success: false, error: error.message, message: error.message };
        return { success: true, data: this.mapDbCoupon(inserted), message: 'Coupon created in Supabase' };
      }
    } catch (err: any) {
      return { success: false, error: err?.message, message: err?.message };
    }
    return { success: false, error: 'Database unavailable', message: 'Database unavailable' };
  }

  /**
   * Admin: Update coupon with optimistic concurrency support
   */
  async updateCoupon(
    id: string,
    payload: UpdateCouponPayload,
    token?: string
  ): Promise<{ success: boolean; data?: CouponItem; error?: string; conflict?: boolean; message?: string }> {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`${API_BASE_URL}/coupons/${id}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(payload),
      });
      if (res.status === 409) {
        const data = await res.json();
        return { success: false, conflict: true, error: data.message || 'Revision conflict', message: data.message };
      }
      const data = await res.json();
      if (data?.success) return data;
    } catch {}

    try {
      if (supabase) {
        const patch: Record<string, any> = { updated_at: new Date().toISOString() };
        if (payload.code !== undefined) patch.code = payload.code.trim().toUpperCase();
        if (payload.description !== undefined) patch.description = payload.description;
        if (payload.discountType !== undefined) patch.discount_type = payload.discountType === 'fixed' ? 'fixed' : 'percentage';
        if (payload.discountValue !== undefined) patch.discount_value = payload.discountValue;
        if (payload.maxDiscountAmount !== undefined) patch.max_discount_amount = payload.maxDiscountAmount;
        if (payload.minPurchaseAmount !== undefined) patch.min_purchase_amount = payload.minPurchaseAmount;
        if (payload.applicableCourses !== undefined) patch.applicable_courses = payload.applicableCourses;
        if (payload.totalUsageLimit !== undefined) patch.max_uses = payload.totalUsageLimit;
        if (payload.isActive !== undefined) { patch.is_active = payload.isActive; patch.active = payload.isActive; }
        if (payload.endDate !== undefined) patch.expires_at = payload.endDate;
        if (payload.expectedRevision !== undefined) patch.version = payload.expectedRevision + 1;

        const { data: updated, error } = await supabase.from('coupons').update(patch).eq('id', id).select('*').single();
        if (error) return { success: false, error: error.message, message: error.message };
        return { success: true, data: this.mapDbCoupon(updated) };
      }
    } catch (err: any) {
      return { success: false, error: err?.message, message: err?.message };
    }
    return { success: false, error: 'Failed to update coupon' };
  }

  /**
   * Admin: Toggle Active/Inactive status
   */
  async toggleCoupon(
    id: string,
    isActive: boolean,
    token?: string
  ): Promise<{ success: boolean; data?: CouponItem; error?: string }> {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`${API_BASE_URL}/coupons/${id}/toggle`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ isActive }),
      });
      const data = await res.json();
      if (data?.success) return data;
    } catch {}

    try {
      if (supabase) {
        const { data: updated, error } = await supabase
          .from('coupons')
          .update({ is_active: isActive, active: isActive, updated_at: new Date().toISOString() })
          .eq('id', id)
          .select('*')
          .single();
        if (error) return { success: false, error: error.message };
        return { success: true, data: this.mapDbCoupon(updated) };
      }
    } catch (err: any) {
      return { success: false, error: err?.message };
    }
    return { success: false, error: 'Failed to toggle coupon' };
  }

  /**
   * Admin: Archive coupon
   */
  async archiveCoupon(id: string, token?: string): Promise<{ success: boolean; error?: string }> {
    try {
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`${API_BASE_URL}/coupons/${id}`, {
        method: 'DELETE',
        headers,
      });
      const data = await res.json();
      if (data?.success) return data;
    } catch {}

    try {
      if (supabase) {
        const { error } = await supabase
          .from('coupons')
          .update({ is_archived: true, is_active: false, active: false, updated_at: new Date().toISOString() })
          .eq('id', id);
        if (error) return { success: false, error: error.message };
        return { success: true };
      }
    } catch (err: any) {
      return { success: false, error: err?.message };
    }
    return { success: false, error: 'Failed to archive coupon' };
  }

  /**
   * Admin: Get usage audit history for a coupon
   */
  async getCouponUsages(
    id: string,
    limit: number = 50,
    token?: string
  ): Promise<{ success: boolean; data: CouponUsageItem[]; error?: string }> {
    try {
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`${API_BASE_URL}/coupons/${id}/usages?limit=${limit}`, { headers });
      const data = await res.json();
      if (data.success && data.data) {
        return { success: true, data: data.data };
      }
    } catch {}

    try {
      if (supabase) {
        const { data: coupon } = await supabase.from('coupons').select('code').eq('id', id).maybeSingle();
        if (coupon?.code) {
          const { data: rows } = await supabase
            .from('payments')
            .select('id, user_id, course_id, amount, created_at')
            .eq('coupon_code', coupon.code)
            .order('created_at', { ascending: false })
            .limit(limit);
          const usages: CouponUsageItem[] = (rows || []).map((r: any) => ({
            id: r.id,
            couponId: id,
            couponCode: coupon.code,
            courseId: r.course_id || '',
            userId: r.user_id || '',
            orderId: r.id,
            paymentId: r.id,
            originalPrice: Number(r.amount || 0),
            discountAmount: 0,
            finalPrice: Number(r.amount || 0),
            usedAt: r.created_at || new Date().toISOString(),
          }));
          return { success: true, data: usages };
        }
      }
    } catch {}
    return { success: true, data: [] };
  }
}

export const couponService = new CouponService();
