import type { User } from './auth';
import type { Lang } from './i18n';
import type { TeacherNotification } from './teacherNotificationTypes';

export type AdminNotification = TeacherNotification & { target: 'students' | 'subscriptions' };

const copy = {
  ru: { pending: 'Ученик ожидает доступа', review: 'Оплата ожидает проверки', failed: 'Ошибка оплаты' },
  ua: { pending: 'Учень очікує доступу', review: 'Оплата очікує перевірки', failed: 'Помилка оплати' },
  en: { pending: 'Student awaiting access', review: 'Payment awaiting review', failed: 'Payment failed' },
};

// IDs include the event date, so a later failed payment is a new notification.
export function buildAdminNotifications(users: User[], lang: Lang, readIds: Set<string>): AdminNotification[] {
  return users.filter(user => user.role === 'student').flatMap(user => {
    const events: AdminNotification[] = [];
    const add = (event: keyof typeof copy.ru, date: string, target: AdminNotification['target']) => {
      const id = `admin:${event}:${user.id}:${date}`;
      events.push({ id, type: copy[lang][event], kind: 'school', text: copy[lang][event], topic: user.name,
        date, read: readIds.has(id), relatedSection: target === 'students' ? 'students' : 'dashboard', studentId: user.id, target });
    };
    if (!user.hasAccess && user.accessStatus === 'pending') add('pending', user.createdAt, 'students');
    if (user.paymentStatus === 'pending_review') add('review', user.createdAt, 'subscriptions');
    if (user.paymentStatus === 'failed') add('failed', user.paymentFailedAt || user.createdAt, 'subscriptions');
    return events;
  }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}
