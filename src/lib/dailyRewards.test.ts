import { describe, it, expect, vi, beforeEach } from 'vitest';
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
import { claimDailyReward, loadDailyRewardStatus, DAILY_REWARDS, usesWebKitRewardAnimation, dailyCardState, dailyClaimLabel, dailyStreakLabel, type DailyRewardStatus } from './dailyRewards';
const status: DailyRewardStatus = { server_day:'2026-12-01', timezone:'Europe/Kyiv', next_reset_at:'2026-12-01T22:00:00Z', claimed_today:false, cycle_day:2, current_streak:1, longest_streak:1, completed_cycles:0, star_balance:33, total_earned:33, awarded:false, auto_open:true };
describe('daily reward contract', () => {
 beforeEach(() => rpc.mockReset());
 it('sums to 85 stars', () => expect(DAILY_REWARDS.reduce((a,b)=>a+b,0)).toBe(85));
 it('shows received, available, future and completed week correctly', () => {
  expect(dailyCardState(status,1)).toBe('received'); expect(dailyCardState(status,2)).toBe('available'); expect(dailyCardState(status,3)).toBe('future');
  for(let day=1;day<=7;day++) expect(dailyCardState({...status,cycle_day:7,claimed_today:true},day)).toBe('received');
  expect(dailyCardState({...status,cycle_day:1,current_streak:7},1)).toBe('available');
 });
 it('passes no client-controlled reward information', async () => {
  rpc.mockResolvedValue({data:status,error:null}); await claimDailyReward(); expect(rpc).toHaveBeenCalledWith('claim_daily_reward');
  await loadDailyRewardStatus(true); expect(rpc).toHaveBeenLastCalledWith('get_daily_reward_status',{_present:true});
 });
 it('does not invent a reward after server/network failure', async () => {
  rpc.mockResolvedValue({data:null,error:new Error('offline')}); await expect(claimDailyReward()).rejects.toThrow('offline');
  rpc.mockResolvedValue({data:{...status,cycle_day:99},error:null}); await expect(claimDailyReward()).rejects.toThrow('Invalid');
 });
 it('localizes claim and streak plurals', () => {
  expect(dailyClaimLabel('ru',5)).toBe('Забрать 5 звёзд'); expect(dailyClaimLabel('ua',25)).toBe('Забрати 25 зірок'); expect(dailyClaimLabel('en',10)).toBe('Collect 10 stars');
  expect(dailyStreakLabel('ru',2)).toBe('Твоя серия: 2 дня подряд'); expect(dailyStreakLabel('ru',11)).toContain('11 дней'); expect(dailyStreakLabel('ua',21)).toContain('21 день'); expect(dailyStreakLabel('en',1)).toBe('Your streak: 1 day in a row');
 });
});

describe('transparent animation browser selection', () => {
 it('uses the WebKit fallback for Safari and all iOS browsers', () => {
  expect(usesWebKitRewardAnimation('Macintosh AppleWebKit Version/18.0 Safari/605')).toBe(true);
  expect(usesWebKitRewardAnimation('iPhone AppleWebKit CriOS/130 Mobile Safari/604')).toBe(true);
  expect(usesWebKitRewardAnimation('iPad AppleWebKit FxiOS/130 Mobile Safari/604')).toBe(true);
  expect(usesWebKitRewardAnimation('Macintosh AppleWebKit Chrome/130 Safari/537',5)).toBe(true);
 });
 it('keeps alpha VP9 for desktop and Android Chrome', () => {
  expect(usesWebKitRewardAnimation('Macintosh AppleWebKit Chrome/130 Safari/537')).toBe(false);
  expect(usesWebKitRewardAnimation('Android AppleWebKit Chrome/130 Mobile Safari/537')).toBe(false);
 });
});
