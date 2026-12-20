import { collection, doc, getDocs, orderBy, query, setDoc } from 'firebase/firestore';
import { API_BASE_URL } from '@/config/api';
import { db, firebaseAuth, isFirebaseConfigured } from '@/lib/firebase';

export interface TransactionRecord {
  id: string;
  user_id: string;
  studentName: string;
  studentEmail: string;
  courseId: string;
  courseTitle: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  orderId: string;
  paymentId: string;
  couponCode?: string;
  status: 'Completed';
  paidAt: string;
}

const LOCAL_TX_KEY = 'kaizenq_completed_transactions_v1';

function readLocalTransactions(): TransactionRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_TX_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalTransactions(list: TransactionRecord[]): void {
  try {
    localStorage.setItem(LOCAL_TX_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export interface PaymentOrderResponse {
  success: boolean;
  alreadyEnrolled?: boolean;
  freeCourse?: boolean;
  orderId?: string;
  razorpayOrderId?: string;
  keyId?: string;
  amount?: number;
  amountInPaise?: number;
  currency?: string;
  course?: {
    id: string;
    title: string;
    price: number;
  };
  couponApplied?: boolean;
  couponCode?: string;
  discountAmount?: number;
  originalAmount?: number;
  finalAmount?: number;
  paymentId?: string;
  enrollment?: any;
  error?: string;
  message?: string;
}

export interface PaymentVerifyResponse {
  success: boolean;
  alreadyEnrolled?: boolean;
  payment?: any;
  enrollment?: any;
  error?: string;
}

export class PaymentService {
  /**
   * 1. Request backend to create a verified payment order (authoritative coupon recalculation)
   */
  async createPaymentOrder(
    courseId: string,
    studentInfo: {
      uid: string;
      email?: string;
      name?: string;
    },
    token?: string,
    couponCode?: string
  ): Promise<PaymentOrderResponse> {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      } else if (studentInfo.uid) {
        headers['x-user-id'] = studentInfo.uid;
        if (studentInfo.email) headers['x-user-email'] = studentInfo.email;
      }

      const res = await fetch(`${API_BASE_URL}/payments/create-order`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          courseId,
          studentId: studentInfo.uid,
          studentEmail: studentInfo.email,
          studentName: studentInfo.name,
          couponCode: couponCode ? couponCode.trim().toUpperCase() : undefined,
        }),
      });

      const data = await res.json();
      return data;
    } catch (err: any) {
      console.error('[PaymentService] createPaymentOrder error:', err);
      return {
        success: false,
        error: err?.message || 'Failed to initialize payment order',
      };
    }
  }

  /**
   * 2. Send transaction details for server-side verification
   */
  async verifyPayment(
    verificationData: {
      orderId: string;
      paymentId?: string;
      signature?: string;
      studentId: string;
      studentEmail?: string;
      studentName?: string;
      courseId?: string;
    },
    token?: string
  ): Promise<PaymentVerifyResponse> {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      } else if (verificationData.studentId) {
        headers['x-user-id'] = verificationData.studentId;
        if (verificationData.studentEmail) headers['x-user-email'] = verificationData.studentEmail;
      }

      const res = await fetch(`${API_BASE_URL}/payments/verify`, {
        method: 'POST',
        headers,
        body: JSON.stringify(verificationData),
      });

      const data = await res.json();
      return data;
    } catch (err: any) {
      console.error('[PaymentService] verifyPayment error:', err);
      return {
        success: false,
        error: err?.message || 'Payment verification failed',
      };
    }
  }

  /**
   * 3. Fetch Payment details
   */
  async getPayment(paymentId: string, token?: string, studentId?: string): Promise<any> {
    try {
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      if (studentId) headers['x-user-id'] = studentId;

      const res = await fetch(`${API_BASE_URL}/payments/${paymentId}`, { headers });
      return await res.json();
    } catch (err) {
      return null;
    }
  }

  /**
   * 4. Record a completed course payment to Firestore `payments` (with local cache fallback)
   */
  async recordCompletedPayment(
    input: Omit<TransactionRecord, 'id' | 'status' | 'paidAt'> & { paidAt?: string }
  ): Promise<TransactionRecord> {
    const uid = firebaseAuth?.currentUser?.uid || input.user_id || 'anonymous';
    const txId = (input.paymentId || input.orderId || `pay_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_');
    const record: TransactionRecord = {
      ...input,
      id: txId,
      user_id: uid,
      status: 'Completed',
      paidAt: input.paidAt || new Date().toISOString(),
    };

    const existing = readLocalTransactions().filter((t) => t.id !== record.id);
    writeLocalTransactions([record, ...existing]);

    if (isFirebaseConfigured && db && firebaseAuth?.currentUser) {
      try {
        await setDoc(doc(db, 'payments', txId), record, { merge: true });
      } catch (err) {
        console.warn('[PaymentService] Could not persist payment to Firestore:', err);
      }
    }

    return record;
  }

  /**
   * 5. Fetch all completed course transactions for Admin Transaction History
   */
  async getAllTransactions(): Promise<TransactionRecord[]> {
    const localList = readLocalTransactions();

    if (isFirebaseConfigured && db) {
      try {
        const snap = await getDocs(
          query(collection(db, 'payments'), orderBy('paidAt', 'desc'))
        );
        const remote = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<TransactionRecord, 'id'>) }))
          .filter((t) => String(t.status || '').toLowerCase() === 'completed' || String(t.status || '').toLowerCase() === 'paid');

        // Merge with any local records not yet synced
        const seen = new Set(remote.map((r) => r.id));
        const merged = [...remote, ...localList.filter((l) => !seen.has(l.id))];
        return merged.sort(
          (a, b) => new Date(b.paidAt || 0).getTime() - new Date(a.paidAt || 0).getTime()
        );
      } catch (err) {
        console.warn('[PaymentService] Firestore getAllTransactions notice:', err);
      }
    }

    return localList.sort(
      (a, b) => new Date(b.paidAt || 0).getTime() - new Date(a.paidAt || 0).getTime()
    );
  }
}

export const paymentService = new PaymentService();
