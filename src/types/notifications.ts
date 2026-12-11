export type ChangelogTag = 'new' | 'improved' | 'fixed';

export interface ChangelogItem {
  tag: ChangelogTag;
  text: string;
}

export interface ChangelogRelease {
  version: string;
  date: string;
  title: string;
  notify_bell: boolean;
  items: ChangelogItem[];
}

export interface ChangelogFile {
  releases: ChangelogRelease[];
}

export type NotificationAction =
  | { type: 'open_skins'; label: string }
  | { type: 'route'; to: string; label: string };

export interface RawAppNotification {
  id: string;
  type: 'welcome' | 'reward' | 'info';
  title: string;
  body: string;
  created_at: string;
  audience: 'all' | 'new_user';
  min_user_created_at?: string;
  action?: NotificationAction;
}

export interface NotificationsFile {
  notifications: RawAppNotification[];
}

export interface BellNotificationItem {
  id: string;
  kind: 'release' | 'event';
  badgeLabel: string;
  title: string;
  body: string;
  timeLabel: string;
  unread: boolean;
  version?: string;
  action?: NotificationAction;
}
