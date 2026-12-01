import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { t, type Lang } from '@/lib/i18n';
import { pricingPlanNameKeys, type PricingPlanId } from '@/lib/pricingCurrency';
import AdminSubscriptions from './AdminSubscriptions';

afterEach(cleanup);

// Radix scrolls the focused option; jsdom does not implement scrolling.
const originalScrollIntoView = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');
beforeAll(() => Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() }));
afterAll(() => {
  if (originalScrollIntoView) Object.defineProperty(Element.prototype, 'scrollIntoView', originalScrollIntoView);
  else Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
});

function setup(lang: Lang = 'ru') {
  const onFilter = vi.fn();
  render(<AdminSubscriptions
    lang={lang}
    rows={[]}
    filteredRows={[]}
    filters={{ query: '', planId: 'all', lessonFormat: 'all', paymentStatus: 'all', subscriptionStatus: 'all' }}
    onFilter={onFilter}
    onRefresh={async () => {}}
    onProfile={vi.fn()}
    onHistory={vi.fn()}
    onAdjust={vi.fn()}
    renderAvatar={() => null}
    formatPlan={value => t(lang, pricingPlanNameKeys[value as PricingPlanId])}
    formatDate={() => '—'}
    paymentLabels={{}}
  />);
  return onFilter;
}

describe('AdminSubscriptions filters', () => {
  it.each(['ru', 'ua', 'en'] as const)('offers all six plans without current subscriptions (%s)', async lang => {
    setup(lang);
    const trigger = screen.getByRole('combobox', { name: lang === 'en' ? 'Plan' : 'Тариф' });
    trigger.focus();
    fireEvent.keyDown(trigger, { key: 'Enter' });

    expect(await screen.findAllByRole('option')).toHaveLength(7);
    for (const key of Object.values(pricingPlanNameKeys)) {
      expect(screen.getByRole('option', { name: t(lang, key) })).toBeInTheDocument();
    }
  });

  it.each([
    ['Активна', 'active'],
    ['Ручной доступ', 'manual_access'],
  ])('allows selecting %s from the subscription statuses', async (label, value) => {
    const onFilter = setup();
    const trigger = screen.getByRole('combobox', { name: 'Статус подписки' });
    trigger.focus();
    fireEvent.keyDown(trigger, { key: 'Enter' });
    expect(await screen.findAllByRole('option')).toHaveLength(3);
    expect(screen.getByRole('option', { name: 'Все статусы' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: label }));

    expect(onFilter).toHaveBeenCalledWith('subscriptionStatus', value);
  });
});
