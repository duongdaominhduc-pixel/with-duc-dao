import { ref, computed } from 'vue';
import { supabase } from '../lib/supabase';
import type {
  BellNotificationItem,
  ChangelogFile,
  ChangelogRelease,
  NotificationsFile,
  RawAppNotification,
} from '../types/notifications';

const STORAGE_READ_IDS = 'withducdao_read_notifs';
const STORAGE_SEEN_VER = 'withducdao_seen_version';
const STORAGE_READ_TIMESTAMPS = 'withducdao_read_notif_timestamps';

const READ_EVENT_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const releases = ref<ChangelogRelease[]>([]);
const eventNotifs = ref<RawAppNotification[]>([]);
const readIds = ref<string[]>(loadCachedReadIds());
const readTimestamps = ref<Record<string, number>>(loadCachedReadTimestamps());
const lastSeenVersion = ref<string>(loadCachedSeenVersion());
const userCreatedAt = ref<string | null>(null);
const loaded = ref(false);
const loading = ref(false);

function dataUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}data/${relativePath}`;
}

function loadCachedReadIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_READ_IDS);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadCachedReadTimestamps(): Record<string, number> {
  try {
    const raw = localStorage.getItem(STORAGE_READ_TIMESTAMPS);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const out: Record<string, number> = {};
      for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
        if (typeof value === 'number' && Number.isFinite(value)) {
          out[key] = value;
        }
      }
      return out;
    }
    return {};
  } catch {
    return {};
  }
}

function loadCachedSeenVersion(): string {
  try {
    return localStorage.getItem(STORAGE_SEEN_VER) || '';
  } catch {
    return '';
  }
}

function persistLocalCache(): void {
  try {
    localStorage.setItem(STORAGE_READ_IDS, JSON.stringify(readIds.value));
    localStorage.setItem(STORAGE_SEEN_VER, lastSeenVersion.value);
    localStorage.setItem(STORAGE_READ_TIMESTAMPS, JSON.stringify(readTimestamps.value));
  } catch {
    // Ignore storage quota errors
  }
}

export async function loadNotificationsAndChangelog(force = false): Promise<void> {
  if ((loaded.value && !force) || loading.value) return;
  loading.value = true;
  try {
    const [clRes, nRes, userRes] = await Promise.all([
      fetch(dataUrl('changelog.json')).then((r) => (r.ok ? (r.json() as Promise<ChangelogFile>) : { releases: [] })),
      fetch(dataUrl('notifications.json')).then((r) => (r.ok ? (r.json() as Promise<NotificationsFile>) : { notifications: [] })),
      supabase.auth.getUser(),
    ]);

    releases.value = Array.isArray(clRes.releases) ? clRes.releases : [];
    eventNotifs.value = Array.isArray(nRes.notifications) ? nRes.notifications : [];

    const uid = userRes.data.user?.id;
    if (uid) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('last_seen_version, read_notification_ids, created_at')
        .eq('id', uid)
        .maybeSingle();

      if (prof) {
        if (typeof prof.last_seen_version === 'string') {
          lastSeenVersion.value = prof.last_seen_version;
        }
        if (Array.isArray(prof.read_notification_ids)) {
          readIds.value = Array.from(new Set([...readIds.value, ...prof.read_notification_ids]));
          // Seed local 7-day window for cloud-synced reads that have no timestamp on this device
          const now = Date.now();
          const nextTs = { ...readTimestamps.value };
          for (const id of readIds.value) {
            if (typeof nextTs[id] !== 'number') nextTs[id] = now;
          }
          readTimestamps.value = nextTs;
        }
        userCreatedAt.value = prof.created_at || null;
        persistLocalCache();
      }
    }
    loaded.value = true;
  } catch (err) {
    console.warn('[notificationStore] Failed to load notifications/changelog:', err);
  } finally {
    loading.value = false;
  }
}

export const latestBellRelease = computed<ChangelogRelease | null>(() => {
  return releases.value.find((r) => r.notify_bell) || null;
});

export const bellNotifications = computed<BellNotificationItem[]>(() => {
  const list: BellNotificationItem[] = [];
  const latest = latestBellRelease.value;

  if (latest) {
    list.push({
      id: `release-${latest.version}`,
      kind: 'release',
      badgeLabel: 'UPDATE',
      title: `Bản cập nhật mới ${latest.version}`,
      body: `${latest.title} — Bấm để xem chi tiết thay đổi.`,
      timeLabel: latest.date,
      unread: lastSeenVersion.value !== latest.version,
      version: latest.version,
      action: { type: 'route', to: '/about#updates', label: 'Xem có gì mới' },
    });
  }

  for (const item of eventNotifs.value) {
    if (item.audience === 'new_user' && item.min_user_created_at && userCreatedAt.value) {
      if (new Date(userCreatedAt.value) < new Date(item.min_user_created_at)) {
        continue;
      }
    }
    const isRead = readIds.value.includes(item.id);
    const readTs = readTimestamps.value[item.id];
    if (isRead && typeof readTs === 'number' && Date.now() - readTs >= READ_EVENT_TTL_MS) {
      continue; // hide read event notifications after 7 days since they were read
    }
    list.push({
      id: item.id,
      kind: 'event',
      badgeLabel: item.type === 'reward' ? 'QUÀ TẶNG' : 'THÔNG BÁO',
      title: item.title,
      body: item.body,
      timeLabel: item.created_at,
      unread: !isRead,
      action: item.action,
    });
  }

  return list;
});

export const unreadCount = computed<number>(() => {
  return bellNotifications.value.filter((n) => n.unread).length;
});

export async function markReleaseSeen(version: string): Promise<void> {
  if (!version || lastSeenVersion.value === version) return;
  lastSeenVersion.value = version;
  persistLocalCache();
  await supabase.rpc('mark_changelog_seen', { p_version: version }).then(
    () => undefined,
    (err) => console.warn('[notificationStore] mark_changelog_seen failed:', err)
  );
}

export async function markNotificationRead(id: string): Promise<void> {
  if (!id || readIds.value.includes(id)) return;
  readIds.value = [...readIds.value, id];
  if (typeof readTimestamps.value[id] !== 'number') {
    readTimestamps.value = { ...readTimestamps.value, [id]: Date.now() };
  }
  persistLocalCache();
  await supabase.rpc('mark_notifications_read', { p_ids: [id] }).then(
    () => undefined,
    (err) => console.warn('[notificationStore] mark_notifications_read failed:', err)
  );
}

export async function markAllNotificationsRead(): Promise<void> {
  const latest = latestBellRelease.value;
  const eventIds = eventNotifs.value.map((e) => e.id);

  const tasks: Promise<unknown>[] = [];
  if (latest && lastSeenVersion.value !== latest.version) {
    lastSeenVersion.value = latest.version;
    tasks.push(
      Promise.resolve(supabase.rpc('mark_changelog_seen', { p_version: latest.version })).catch(() => undefined)
    );
  }
  const missingIds = eventIds.filter((id) => !readIds.value.includes(id));
  if (missingIds.length > 0) {
    readIds.value = Array.from(new Set([...readIds.value, ...missingIds]));
    const now = Date.now();
    const nextTs = { ...readTimestamps.value };
    for (const id of missingIds) {
      if (typeof nextTs[id] !== 'number') nextTs[id] = now;
    }
    readTimestamps.value = nextTs;
    tasks.push(
      Promise.resolve(supabase.rpc('mark_notifications_read', { p_ids: missingIds })).catch(() => undefined)
    );
  }
  persistLocalCache();
  await Promise.all(tasks);
}

export function useNotificationStore() {
  return {
    releases,
    bellNotifications,
    unreadCount,
    latestBellRelease,
    loadNotificationsAndChangelog,
    markReleaseSeen,
    markNotificationRead,
    markAllNotificationsRead,
  };
}
