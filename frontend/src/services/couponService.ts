import { collection, doc, getDoc, getDocs, limit as fsLimit, orderBy, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { API_BASE_URL } from '@/config/api';
import { db } from '@/lib/firebase';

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

    // Cloud Firestore coupons fallback validation
    try {
      if (db) {
        const code = params.couponCode.trim().toUpperCase();
        const snap = await getDocs(query(collection(db, 'coupons'), where('code', '==', code), fsLimit(1)));
        const row = snap.empty ? null : ({ id: snap.docs[0].id, ...snap.docs[0].data() } as any);

        if (row && row.is_active !== false && row.is_archived !== true) {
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
    } catch (fsErr) {
      console.warn('[CouponService] Firestore validateCoupon notice:', fsErr);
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

    // Cloud Firestore coupons source
    try {
      if (db) {
        const snap = await getDocs(query(collection(db, 'coupons'), orderBy('created_at', 'desc')));
        let rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
        if (!params.includeArchived) {
          rows = rows.filter((r) => r.is_archived !== true);
        }
        if (params.isActive !== undefined) {
          rows = rows.filter((r) => r.is_active === params.isActive);
        }
        if (params.search) {
          const s = params.search.toLowerCase();
          rows = rows.filter((r) => String(r.code || '').toLowerCase().includes(s));
        }
        const mapped = rows.map((r) => this.mapDbCoupon(r));
        return { success: true, data: mapped, count: mapped.length };
      }
    } catch (err: any) {
      console.error('[CouponService] Firestore listCoupons error:', err);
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
        if (db) {
          const docId = data.data.id || dbRow.id || `cpn_${Date.now()}`;
          await setDoc(doc(db, 'coupons', docId), { ...dbRow, id: docId }, { merge: true });
        }
        return data;
      }
    } catch {}

    try {
      if (db) {
        const docId = dbRow.id || `cpn_${Date.now()}`;
        const row = { ...dbRow, id: docId, created_at: new Date().toISOString() };
        await setDoc(doc(db, 'coupons', docId), row, { merge: true });
        return { success: true, data: this.mapDbCoupon(row), message: 'Coupon created in Firestore' };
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
      if (db) {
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

        const ref = doc(db, 'coupons', id);
        await setDoc(ref, patch, { merge: true });
        const snap = await getDoc(ref);
        return { success: true, data: this.mapDbCoupon({ id: snap.id, ...(snap.data() || patch) }) };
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
      if (db) {
        const ref = doc(db, 'coupons', id);
        await updateDoc(ref, { is_active: isActive, active: isActive, updated_at: new Date().toISOString() });
        const snap = await getDoc(ref);
        return { success: true, data: this.mapDbCoupon({ id: snap.id, ...(snap.data() || {}) }) };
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
      if (db) {
        await updateDoc(doc(db, 'coupons', id), {
          is_archived: true,
          is_active: false,
          active: false,
          updated_at: new Date().toISOString(),
        });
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
      if (db) {
        const cSnap = await getDoc(doc(db, 'coupons', id));
        const couponCode = cSnap.exists() ? (cSnap.data() as any)?.code : undefined;
        if (couponCode) {
          const pSnap = await getDocs(
            query(
              collection(db, 'payments'),
              where('coupon_code', '==', couponCode),
              orderBy('created_at', 'desc'),
              fsLimit(limit)
            )
          );
          const usages: CouponUsageItem[] = pSnap.docs.map((d) => {
            const r = d.data() as any;
            return {
              id: d.id,
              couponId: id,
              couponCode,
              courseId: r.course_id || '',
              userId: r.user_id || '',
              orderId: d.id,
              paymentId: d.id,
              originalPrice: Number(r.amount || 0),
              discountAmount: 0,
              finalPrice: Number(r.amount || 0),
              usedAt: r.created_at || new Date().toISOString(),
            };
          });
          return { success: true, data: usages };
        }
      }
    } catch {}
    return { success: true, data: [] };
  }
}

export const couponService = new CouponService();
