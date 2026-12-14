import { supabase } from '@/lib/supabase';
import { webNotificationService } from './webNotificationService';
import { toast } from 'sonner';

export interface NotificationItem {
  id: string;
  title: string;
  desc: string;
  time: string;
  read: boolean;
  type?: 'course' | 'assignment' | 'live_class' | 'achievement' | 'system' | 'info' | 'success' | 'warning' | 'certificate';
  createdAt: string;
  link?: string;
  recipientId?: string;
  recipientRole?: 'student' | 'admin' | 'all';
}

const LOCAL_STORAGE_KEY = 'shaivika_realtime_notifications_v2';
const DELETED_NOTIFS_KEY = 'shaivika_deleted_notifications_v1';

const DEFAULT_ENTERPRISE_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif_welcome_system',
    title: 'Welcome to KaizenQ AI LMS 3.0',
    desc: 'Your AI learning engine, interactive sandboxes, and skill analytics are fully active.',
    time: 'Just now',
    read: false,
    type: 'system',
    createdAt: new Date().toISOString(),
    link: '/dashboard',
    recipientRole: 'all',
  },
  {
    id: 'notif_c_compiler_ready',
    title: 'C Programming Sandbox Active',
    desc: 'Interactive GCC Compiler is now live in Practice Hub with 10+ code labs and live console.',
    time: '15m ago',
    read: false,
    type: 'assignment',
    createdAt: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
    link: '/dashboard?tab=practice-hub',
    recipientRole: 'all',
  },
  {
    id: 'notif_leaderboard_update',
    title: 'Cohort Leaderboard Live Sync',
    desc: 'Rankings have been updated with latest XP and module completion metrics.',
    time: '2h ago',
    read: true,
    type: 'achievement',
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    link: '/dashboard?tab=leaderboard',
    recipientRole: 'all',
  },
];

class NotificationService {
  private listeners: Set<(items: NotificationItem[]) => void> = new Set();

  private getDeletedIds(): Set<string> {
    try {
      const saved = localStorage.getItem(DELETED_NOTIFS_KEY);
      if (saved) return new Set(JSON.parse(saved));
    } catch {}
    return new Set();
  }

  private addDeletedId(id: string): void {
    const set = this.getDeletedIds();
    set.add(id);
    try {
      localStorage.setItem(DELETED_NOTIFS_KEY, JSON.stringify(Array.from(set)));
    } catch {}
  }

  private getLocalNotifications(): NotificationItem[] {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      const deletedIds = this.getDeletedIds();
      if (saved !== null) {
        const parsed: NotificationItem[] = JSON.parse(saved);
        if (parsed.length > 0) {
          return parsed.filter((item) => !deletedIds.has(item.id));
        }
      }
      // If empty or never saved, seed with default enterprise notifications
      return DEFAULT_ENTERPRISE_NOTIFICATIONS.filter((item) => !deletedIds.has(item.id));
    } catch (e) {
      console.warn('Failed to parse local notifications cache:', e);
    }
    return DEFAULT_ENTERPRISE_NOTIFICATIONS;
  }

  private saveLocalNotifications(items: NotificationItem[]): void {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items));
      this.notifyListeners(items);
    } catch (e) {
      console.warn('Failed to save local notifications cache:', e);
    }
  }

  private notifyListeners(items: NotificationItem[]): void {
    this.listeners.forEach((cb) => cb(items));
  }

  /**
   * Subscribe to real-time notification updates from Supabase database & local store.
   */
  subscribeToNotifications(
    userId: string | undefined,
    callback: (notifications: NotificationItem[]) => void
  ): () => void {
    this.listeners.add(callback);
    callback(this.getLocalNotifications());

    const sb = supabase;
    if (!userId || !sb) {
      return () => {
        this.listeners.delete(callback);
      };
    }

    const deletedIds = this.getDeletedIds();
    const syncRemote = async () => {
      try {
        const { data } = await sb
          .from('notifications')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(50);
        if (Array.isArray(data) && data.length > 0) {
          const items: NotificationItem[] = data
            .filter((row: any) => !deletedIds.has(row.id) && (!row.recipient_id || row.recipient_id === userId || row.recipient_role === 'all'))
            .map((row: any) => ({
              id: row.id,
              title: row.title || 'Platform Alert',
              desc: row.description || row.desc || '',
              time: row.created_at ? this.formatTimeAgo(row.created_at) : 'Recently',
              read: Boolean(row.read),
              type: row.type || 'info',
              createdAt: row.created_at || new Date().toISOString(),
              link: row.link,
              recipientId: row.recipient_id,
              recipientRole: row.recipient_role,
            }));
          if (items.length > 0) this.saveLocalNotifications(items);
        }
      } catch {}
    };

    void syncRemote();
    const channel = sb
      .channel(`notifications-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => {
        void syncRemote();
      })
      .subscribe();

    return () => {
      this.listeners.delete(callback);
      supabase?.removeChannel(channel);
    };
  }

  async toggleRead(notificationId: string): Promise<void> {
    const current = this.getLocalNotifications();
    let nextReadState = true;
    const updated = current.map((item) => {
      if (item.id === notificationId) {
        nextReadState = !item.read;
        return { ...item, read: nextReadState };
      }
      return item;
    });
    this.saveLocalNotifications(updated);

    if (supabase) {
      try { await supabase.from('notifications').update({ read: nextReadState }).eq('id', notificationId); } catch {}
    }
  }

  async markAsRead(notificationId: string): Promise<void> {
    const current = this.getLocalNotifications();
    const updated = current.map((item) =>
      item.id === notificationId ? { ...item, read: true } : item
    );
    this.saveLocalNotifications(updated);

    if (supabase) {
      try { await supabase.from('notifications').update({ read: true }).eq('id', notificationId); } catch {}
    }
  }

  async deleteNotification(notificationId: string): Promise<void> {
    this.addDeletedId(notificationId);
    const current = this.getLocalNotifications();
    this.saveLocalNotifications(current.filter((item) => item.id !== notificationId));

    if (supabase) {
      try { await supabase.from('notifications').delete().eq('id', notificationId); } catch {}
    }
  }

  async markAllAsRead(): Promise<void> {
    const current = this.getLocalNotifications();
    this.saveLocalNotifications(current.map((item) => ({ ...item, read: true })));
  }

  async clearAll(): Promise<void> {
    const current = this.getLocalNotifications();
    current.forEach((item) => this.addDeletedId(item.id));
    this.saveLocalNotifications([]);
  }

  async sendNotification(payload: {
    title: string;
    desc: string;
    type?: 'info' | 'success' | 'warning' | 'certificate' | 'assignment';
    recipientId?: string;
    recipientRole?: 'student' | 'admin' | 'all';
    link?: string;
  }): Promise<void> {
    const newId = `notif_${Date.now()}`;
    const newItem: NotificationItem = {
      id: newId,
      title: payload.title,
      desc: payload.desc,
      time: 'Just now',
      read: false,
      type: payload.type || 'info',
      createdAt: new Date().toISOString(),
      link: payload.link,
      recipientId: payload.recipientId,
      recipientRole: payload.recipientRole || 'all',
    };

    const current = this.getLocalNotifications();
    this.saveLocalNotifications([newItem, ...current]);

    if (supabase) {
      try {
        await supabase.from('notifications').insert({
          id: newId,
          title: newItem.title,
          description: newItem.desc,
          type: newItem.type,
          recipient_id: newItem.recipientId,
          recipient_role: newItem.recipientRole,
          link: newItem.link,
          read: false,
          created_at: newItem.createdAt,
        });
      } catch {}
    } else {
      try {
        webNotificationService.sendNotification(newItem.title, {
          body: newItem.desc,
          url: newItem.link || '/dashboard/courses',
        });
      } catch {}
    }
  }

  /**
   * Alias / compatibility method for sendNotification to support addNotification callers
   */
  async addNotification(payload: {
    title: string;
    desc: string;
    type?: 'info' | 'success' | 'warning' | 'certificate' | 'assignment' | 'live_class' | string;
    recipientId?: string;
    recipientRole?: 'student' | 'admin' | 'all';
    link?: string;
  }): Promise<void> {
    return this.sendNotification(payload as any);
  }

  private formatTimeAgo(isoString: string): string {
    const sec = Math.floor((Date.now() - new Date(isoString).getTime()) / 1000);
    if (sec < 60) return 'Just now';
    if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
    if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`;
    return `${Math.floor(sec / 86400)}d ago`;
  }
}

export const notificationService = new NotificationService();
