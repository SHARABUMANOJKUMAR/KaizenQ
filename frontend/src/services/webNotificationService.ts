// Web Notification Service
// Handles native Browser Notification API, permissions, synthetic Web Audio chime, and action clicks.

import { doc, setDoc } from 'firebase/firestore';
import { toast } from 'sonner';
import { db, firebaseAuth } from '@/lib/firebase';

class WebNotificationService {
  private audioCtx: AudioContext | null = null;
  private NOTIFIED_CACHE_KEY = 'kaizenq_web_notified_classes_v1';
  private PUSH_SUB_CACHE_KEY = 'kaizenq_web_push_subscription_v1';
  private swRegistration: ServiceWorkerRegistration | null = null;

  public getVapidPublicKey(): string {
    return String(import.meta.env.VITE_VAPID_PUBLIC_KEY || '').trim();
  }

  public isPushSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      this.isSupported()
    );
  }

  private urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const buffer = new ArrayBuffer(rawData.length);
    const outputArray = new Uint8Array(buffer);
    for (let i = 0; i < rawData.length; i += 1) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  private isSoundEnabled(): boolean {
    try {
      if (localStorage.getItem('shaivika_sound_muted') === 'true') return false;
      const raw = localStorage.getItem('kaizenq_user_prefs_v1');
      if (!raw) return true;
      const parsed = JSON.parse(raw);
      return parsed.soundEffects !== false;
    } catch {
      return true;
    }
  }

  public async registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
    try {
      if (this.swRegistration) return this.swRegistration;
      const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      this.swRegistration = registration;
      return registration;
    } catch (err) {
      console.warn('[WebNotificationService] Service worker registration failed:', err);
      return null;
    }
  }

  public async subscribeToWebPush(): Promise<PushSubscription | null> {
    if (!this.isPushSupported()) return null;
    const vapidKey = this.getVapidPublicKey();
    if (!vapidKey) return null;

    try {
      const registration = await this.registerServiceWorker();
      if (!registration) return null;
      await navigator.serviceWorker.ready;

      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: this.urlBase64ToUint8Array(vapidKey),
        });
      }

      try {
        localStorage.setItem(this.PUSH_SUB_CACHE_KEY, JSON.stringify(subscription.toJSON()));
      } catch {}

      if (db && firebaseAuth?.currentUser) {
        try {
          await setDoc(
            doc(db, 'profiles', firebaseAuth.currentUser.uid),
            {
              pushSubscription: subscription.toJSON(),
              pushEnabled: true,
              pushUpdatedAt: new Date().toISOString(),
            },
            { merge: true }
          );
        } catch {}
      }

      return subscription;
    } catch (err) {
      console.warn('[WebNotificationService] Web Push subscription error:', err);
      return null;
    }
  }

  public async unsubscribeFromWebPush(): Promise<boolean> {
    try {
      const registration = await this.registerServiceWorker();
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await subscription.unsubscribe();
      }
      localStorage.removeItem(this.PUSH_SUB_CACHE_KEY);
      if (db && firebaseAuth?.currentUser) {
        try {
          await setDoc(
            doc(db, 'profiles', firebaseAuth.currentUser.uid),
            {
              pushSubscription: null,
              pushEnabled: false,
              pushUpdatedAt: new Date().toISOString(),
            },
            { merge: true }
          );
        } catch {}
      }
      return true;
    } catch (err) {
      console.warn('[WebNotificationService] Unsubscribe error:', err);
      return false;
    }
  }

  public async getPushSubscriptionStatus(): Promise<{
    supported: boolean;
    pushSupported: boolean;
    permission: NotificationPermission;
    subscribed: boolean;
    vapidConfigured: boolean;
    endpoint?: string;
  }> {
    const supported = this.isSupported();
    const pushSupported = this.isPushSupported();
    const permission = this.getPermission();
    const vapidConfigured = Boolean(this.getVapidPublicKey());

    if (!pushSupported || permission !== 'granted') {
      return { supported, pushSupported, permission, subscribed: false, vapidConfigured };
    }

    try {
      const registration = await this.registerServiceWorker();
      const subscription = await registration?.pushManager.getSubscription();
      return {
        supported,
        pushSupported,
        permission,
        subscribed: Boolean(subscription),
        vapidConfigured,
        endpoint: subscription?.endpoint,
      };
    } catch {
      return { supported, pushSupported, permission, subscribed: false, vapidConfigured };
    }
  }

  /**
   * Check if the browser supports the HTML5 Notification API
   */
  public isSupported(): boolean {
    return typeof window !== 'undefined' && 'Notification' in window && typeof window.Notification !== 'undefined';
  }

  /**
   * Get the current notification permission ('granted' | 'denied' | 'default')
   */
  public getPermission(): NotificationPermission {
    if (!this.isSupported()) return 'denied';
    try {
      return Notification.permission;
    } catch {
      return 'denied';
    }
  }

  /**
   * Request user permission for browser web notifications
   */
  public async requestPermission(): Promise<NotificationPermission> {
    if (!this.isSupported()) {
      toast.info('🔔 Web notifications active in-app on this device.');
      this.playChime();
      return 'granted';
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        await this.subscribeToWebPush();
        toast.success('🔔 Web & Browser Notifications enabled!');
        this.playChime();
      } else if (permission === 'denied') {
        toast.info('Notifications blocked in browser. In-app alerts remain active.');
      }
      return permission;
    } catch (err) {
      console.warn('[WebNotificationService] Permission error:', err);
      return 'denied';
    }
  }

  /**
   * Synthesize a clean, pleasant notification chime using Web Audio API
   * Zero external MP3/audio file dependencies!
   */
  public playChime(urgent = false): void {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;

      if (!this.audioCtx || this.audioCtx.state === 'suspended') {
        this.audioCtx = new AudioContextClass();
      }

      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }

      const now = this.audioCtx.currentTime;

      // Note 1: 523.25 Hz (C5)
      const osc1 = this.audioCtx.createOscillator();
      const gain1 = this.audioCtx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(523.25, now);
      gain1.gain.setValueAtTime(0.12, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc1.connect(gain1);
      gain1.connect(this.audioCtx.destination);
      osc1.start(now);
      osc1.stop(now + 0.35);

      // Note 2: 659.25 Hz (E5) or 783.99 Hz (G5)
      const osc2 = this.audioCtx.createOscillator();
      const gain2 = this.audioCtx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(urgent ? 880 : 659.25, now + 0.12);
      gain2.gain.setValueAtTime(0.15, now + 0.12);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc2.connect(gain2);
      gain2.connect(this.audioCtx.destination);
      osc2.start(now + 0.12);
      osc2.stop(now + 0.55);

      if (urgent) {
        // High alert Note 3: 1046.50 Hz (C6)
        const osc3 = this.audioCtx.createOscillator();
        const gain3 = this.audioCtx.createGain();
        osc3.type = 'sine';
        osc3.frequency.setValueAtTime(1046.5, now + 0.25);
        gain3.gain.setValueAtTime(0.18, now + 0.25);
        gain3.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
        osc3.connect(gain3);
        gain3.connect(this.audioCtx.destination);
        osc3.start(now + 0.25);
        osc3.stop(now + 0.7);
      }
    } catch {
      // Audio autoplay policy might block without prior interaction; fail silently
    }
  }

  private getNotifiedClassIds(): Set<string> {
    try {
      const raw = localStorage.getItem(this.NOTIFIED_CACHE_KEY);
      if (raw) return new Set(JSON.parse(raw));
    } catch {}
    return new Set();
  }

  private markClassNotified(key: string): void {
    try {
      const set = this.getNotifiedClassIds();
      set.add(key);
      localStorage.setItem(this.NOTIFIED_CACHE_KEY, JSON.stringify(Array.from(set)));
    } catch {}
  }

  /**
   * Display a native system/browser notification
   */
  public sendNotification(
    title: string,
    options: {
      body: string;
      tag?: string;
      url?: string;
      urgent?: boolean;
      icon?: string;
    }
  ): boolean {
    try {
      if (this.isSoundEnabled()) {
        this.playChime(options.urgent);
      }

      if (!this.isSupported()) return false;
      let permission: string = 'denied';
      try {
        permission = Notification.permission;
      } catch {
        return false;
      }
      if (permission !== 'granted') return false;

      if (this.swRegistration && typeof this.swRegistration.showNotification === 'function') {
        this.swRegistration
          .showNotification(title, {
            body: options.body,
            icon: options.icon || '/favicon.svg',
            badge: '/favicon.svg',
            tag: options.tag,
            requireInteraction: options.urgent || false,
            data: { url: options.url || '/dashboard' },
          })
          .catch(() => {});
        return true;
      }

      const notif = new Notification(title, {
        body: options.body,
        icon: options.icon || '/favicon.svg',
        tag: options.tag,
        requireInteraction: options.urgent || false,
      });

      notif.onclick = () => {
        window.focus();
        if (options.url) {
          window.location.href = options.url;
        }
        notif.close();
      };

      return true;
    } catch (e) {
      console.warn('[WebNotificationService] Failed to send web notification:', e);
      return false;
    }
  }

  /**
   * Notify students when a new faculty instructor is onboarded by Administrator
   */
  public notifyInstructorOnboarded(instructorName: string, specialty?: string): void {
    if (!instructorName) return;
    try {
      const cacheKey = `inst_onboard_${instructorName.toLowerCase().replace(/\s+/g, '_')}`;
      if (this.getNotifiedClassIds().has(cacheKey)) return;
      this.markClassNotified(cacheKey);

      const title = `👨‍🏫 New Assigned Instructor: ${instructorName}`;
      const body = `${instructorName} has joined the faculty for ${specialty || 'Technical Studies'}.`;
      const targetUrl = '/dashboard/courses';

      this.sendNotification(title, {
        body,
        tag: cacheKey,
        url: targetUrl,
        urgent: false,
      });

      toast.info(`👨‍🏫 New Assigned Instructor: ${instructorName}`, {
        description: `Specialty: ${specialty || 'Technical Studies'} • Check available courses.`,
        duration: 8000,
        action: {
          label: 'View Courses',
          onClick: () => {
            window.location.href = targetUrl;
          },
        },
      });
    } catch (err) {
      console.warn('[WebNotificationService] notifyInstructorOnboarded error:', err);
    }
  }
}

export const webNotificationService = new WebNotificationService();
