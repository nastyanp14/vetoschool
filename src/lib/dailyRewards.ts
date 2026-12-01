import { supabase } from '@/integrations/supabase/client';
import { t, type Lang } from './i18n';

export const DAILY_REWARDS = [5, 5, 10, 10, 15, 15, 25] as const;
export interface DailyRewardStatus {
  server_day: string;
  timezone: string;
  next_reset_at: string;
  claimed_today: boolean;
  cycle_day: number;
  current_streak: number;
  longest_streak: number;
  completed_cycles: number;
  star_balance: number;
  total_earned: number;
  awarded: boolean;
  auto_open: boolean;
}

function parseStatus(data: unknown): DailyRewardStatus {
  const s = data as DailyRewardStatus | null;
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s.server_day) || !Number.isInteger(s.cycle_day)
      || s.cycle_day < 1 || s.cycle_day > 7 || typeof s.claimed_today !== 'boolean'
      || !Number.isFinite(Date.parse(s.next_reset_at)) || !Number.isFinite(s.star_balance)) {
    throw new Error('Invalid daily reward response');
  }
  return s;
}
export async function loadDailyRewardStatus(present = false): Promise<DailyRewardStatus> {
  const { data, error } = await supabase.rpc('get_daily_reward_status', { _present: present });
  if (error) throw error;
  return parseStatus(data);
}
export async function claimDailyReward(): Promise<DailyRewardStatus> {
  // No amount, user ID, timezone or date is accepted by the claim RPC.
  const { data, error } = await supabase.rpc('claim_daily_reward');
  if (error) throw error;
  return parseStatus(data);
}
export function dailyCardState(status: DailyRewardStatus, day: number) {
  if (day < status.cycle_day || (day === status.cycle_day && status.claimed_today)) return 'received';
  return day === status.cycle_day ? 'available' : 'future';
}
export function dailyPlural(lang: Lang, n: number, type: 'stars' | 'days') {
  const category = new Intl.PluralRules(lang === 'ua' ? 'uk' : lang).select(n);
  return t(lang, `daily_${type}_${category === 'one' ? 'one' : category === 'few' ? 'few' : 'many'}`);
}
export function dailyClaimLabel(lang: Lang, amount: number) {
  return t(lang, 'daily_claim').replace('{n}', String(amount)).replace('{stars}', dailyPlural(lang, amount, 'stars'));
}
export function dailyStreakLabel(lang: Lang, streak: number) {
  return t(lang, 'daily_streak').replace('{n}', String(streak)).replace('{days}', dailyPlural(lang, streak, 'days'));
}

// Every browser on iOS uses WebKit, including Chrome/Firefox with their own UA.
export function usesWebKitRewardAnimation(userAgent: string, maxTouchPoints = 0) {
  return /iPad|iPhone|iPod/i.test(userAgent)
    || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1)
    || (/Safari/i.test(userAgent) && !/Chrome|Chromium|Android|Edg|OPR|Firefox/i.test(userAgent));
}
