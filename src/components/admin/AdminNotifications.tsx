import { useEffect, useMemo, useState } from 'react';
import { loadAllUsers, type User } from '@/lib/auth';
import type { Lang } from '@/lib/i18n';
import { buildAdminNotifications, type AdminNotification } from '@/lib/adminNotifications';
import TeacherNotifications from '../teacher/TeacherNotifications';

const copy = {
  ru: { subtitle: 'Ученики, доступ и оплата — всё важное здесь', emptyHint: 'Здесь появятся ученики, ожидающие доступа, оплаты на проверке и ошибки платежей.', error: 'Не удалось обновить уведомления. Откройте панель ещё раз.' },
  ua: { subtitle: 'Учні, доступ та оплата — усе важливе тут', emptyHint: 'Тут з’являться учні, які очікують доступу, оплати на перевірці та помилки платежів.', error: 'Не вдалося оновити сповіщення. Відкрийте панель ще раз.' },
  en: { subtitle: 'Student, access and payment updates, all in one place', emptyHint: 'Students awaiting access, payments awaiting review and failed payments will appear here.', error: 'Could not refresh notifications. Open the panel again to retry.' },
};

function readState(key: string): Set<string> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) || '[]');
    return new Set(Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []);
  } catch { return new Set(); }
}

export default function AdminNotifications({ adminId, users, lang, onOpen }: {
  adminId: string; users: User[]; lang: Lang; onOpen: (notification: AdminNotification) => void;
}) {
  const storageKey = `vetoschool:admin-notifications:read:${adminId}`;
  const [readIds, setReadIds] = useState(() => readState(storageKey));
  const [loadError, setLoadError] = useState(false);
  const notifications = useMemo(() => buildAdminNotifications(users, lang, readIds), [users, lang, readIds]);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (!event.key || event.key === storageKey) setReadIds(readState(storageKey));
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [storageKey]);

  return <TeacherNotifications
    teacherId={`admin:${adminId}`}
    lang={lang}
    notifications={notifications}
    presentation={{ ...copy[lang], ...(loadError ? { subtitle: copy[lang].error } : {}), label: item => item.type }}
    onOpenChange={open => {
      if (open) void loadAllUsers().then(() => setLoadError(false)).catch(() => setLoadError(true));
    }}
    onRead={item => {
      setReadIds(previous => {
        const next = new Set([...readState(storageKey), ...previous, item.id]);
        try { localStorage.setItem(storageKey, JSON.stringify([...next])); } catch { /* Keep the current session usable. */ }
        return next;
      });
    }}
    onOpen={item => {
      const notification = notifications.find(candidate => candidate.id === item.id);
      if (notification) onOpen(notification);
    }}
  />;
}
