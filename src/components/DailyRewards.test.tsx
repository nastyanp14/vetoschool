import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
const mocks=vi.hoisted(()=>({claim:vi.fn(),load:vi.fn(),play:vi.fn(),unlock:vi.fn(),toggle:vi.fn()}));
vi.mock('@/lib/dailyRewards',async original=>({...await original<typeof import('@/lib/dailyRewards')>(),claimDailyReward:mocks.claim,loadDailyRewardStatus:mocks.load}));
vi.mock('@/hooks/useDailyRewardSounds',()=>({useDailyRewardSounds:()=>({play:mocks.play,unlock:mocks.unlock,enabled:true,toggle:mocks.toggle})}));
import DailyRewards, { RewardDialog } from './DailyRewards';
import type { DailyRewardStatus } from '@/lib/dailyRewards';
const status:DailyRewardStatus={server_day:'2026-12-01',timezone:'Europe/Kyiv',next_reset_at:'2099-12-01T22:00:00Z',claimed_today:false,cycle_day:2,current_streak:1,longest_streak:1,completed_cycles:0,star_balance:33,total_earned:33,awarded:false,auto_open:true};
const done={...status,claimed_today:true,current_streak:2,star_balance:38,awarded:true,auto_open:false};
beforeEach(()=>{const store=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(key:string)=>store.get(key)??null,setItem:(key:string,value:string)=>store.set(key,value),clear:()=>store.clear()});mocks.claim.mockReset();mocks.load.mockReset();mocks.play.mockReset();mocks.unlock.mockReset();mocks.toggle.mockReset();mocks.load.mockResolvedValue(status);});
afterEach(()=>{cleanup();vi.useRealTimers();});
const renderDialog=(onUpdate=vi.fn())=>render(<RewardDialog lang="ru" status={status} loading={false} loadError={false} onClose={()=>{}} onRetry={()=>{}} onUpdate={onUpdate}/>);
describe('daily rewards',()=>{
 it('prevents double click while the server claim is pending',async()=>{
  let resolve!:(value:DailyRewardStatus)=>void;mocks.claim.mockReturnValue(new Promise(r=>{resolve=r;}));const update=vi.fn();renderDialog(update);
  fireEvent.click(screen.getByRole('button',{name:'Забрать 5 звёзд'}));fireEvent.click(screen.getByRole('button',{name:'Начисляем звёзды…'}));expect(mocks.claim).toHaveBeenCalledTimes(1);
  await act(async()=>resolve(done));expect(update).toHaveBeenCalledWith(done);
 });
 it.each([[1,5],[3,10],[5,15],[7,25]])('celebrates only the claimed day %s card after server credit (%s stars)',async(day,stars)=>{
  let resolve!:(value:DailyRewardStatus)=>void;mocks.claim.mockReturnValue(new Promise(r=>{resolve=r;}));
  render(<RewardDialog lang="ru" status={{...status,cycle_day:day}} loading={false} loadError={false} onClose={()=>{}} onRetry={()=>{}} onUpdate={()=>{}}/>);
  expect(document.querySelector('video')).toBeNull();
  expect(document.querySelector('img[src*="chest-safari"]')).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:new RegExp(`Забрать ${stars}`)}));
  expect(screen.queryByRole('status',{name:'Награда получена!'})).toBeNull();
  expect(document.querySelector('[data-celebrating]')).toBeNull();
  expect(mocks.play).not.toHaveBeenCalled();
  await act(async()=>resolve({...done,cycle_day:day,star_balance:33+stars}));
  expect(mocks.play).toHaveBeenCalledTimes(1);
  const cards=screen.getAllByRole('listitem');
  expect(document.querySelectorAll('[data-celebrating="true"]').length).toBe(1);
  expect(cards[day-1].getAttribute('data-celebrating')).toBe('true');
  expect(cards[day-1].contains(screen.getByRole('status',{name:'Награда получена!'}))).toBe(true);
  expect(screen.getByRole('status',{name:'Награда получена!'}).textContent).toBe(`+${stars}`);
  expect(document.querySelector('.daily-rewards-credit')).toBeNull();
 });
 it('recovers a committed claim after a lost response',async()=>{
  mocks.claim.mockRejectedValue(new Error('offline'));mocks.load.mockResolvedValue({...done,awarded:false});const update=vi.fn();renderDialog(update);
  fireEvent.click(screen.getByRole('button',{name:'Забрать 5 звёзд'}));await waitFor(()=>expect(update).toHaveBeenCalledWith({...done,awarded:false}));expect(screen.queryByRole('alert')).toBeNull();
 });
 it('allows retry when the server confirms no award',async()=>{
  mocks.claim.mockRejectedValue(new Error('offline'));mocks.load.mockResolvedValue(status);renderDialog();fireEvent.click(screen.getByRole('button',{name:'Забрать 5 звёзд'}));
  await screen.findByRole('alert');expect((screen.getByRole('button',{name:'Забрать 5 звёзд'}) as HTMLButtonElement).disabled).toBe(false);
 });
 it('reopens an unclaimed reward after reload despite old presentation flags',async()=>{
  mocks.load.mockResolvedValue({...status,auto_open:false});
  localStorage.setItem('vetoschool:daily-reward-seen:presentation-test',status.server_day);
  const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
  const content=<QueryClientProvider client={client}><DailyRewards userId="presentation-test" lang="en" onBalance={()=>{}}/></QueryClientProvider>;
  const view=render(content);
  await screen.findByRole('dialog');
  expect(screen.queryByRole('button',{name:'Daily reward'})).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Close daily rewards'}));
  await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());
  await act(async()=>{await client.refetchQueries({queryKey:['daily-rewards','presentation-test']});});
  expect(screen.queryByRole('dialog')).toBeNull();
  view.unmount();render(content);
  await screen.findByRole('dialog');
 });
 it('updates the shared balance after credit and stays hidden after reload',async()=>{
  const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
  const balance=vi.fn();
  const content=<QueryClientProvider client={client}><DailyRewards userId="balance-test" lang="ru" onBalance={balance}/></QueryClientProvider>;
  const view=render(content);
  await screen.findByRole('dialog');
  mocks.claim.mockResolvedValue(done);
  fireEvent.click(screen.getByRole('button',{name:'Забрать 5 звёзд'}));
  await waitFor(()=>expect(balance).toHaveBeenCalledWith(done));
  expect((screen.getByRole('button',{name:'Награда получена!'}) as HTMLButtonElement).disabled).toBe(true);
  view.unmount();mocks.load.mockResolvedValue({...done,awarded:false});
  render(content);
  await waitFor(()=>expect(balance).toHaveBeenLastCalledWith({...done,awarded:false}));
  expect(screen.queryByRole('dialog')).toBeNull();
 });
 it('waits for fresh status before offering a cached unclaimed reward',async()=>{
  const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
  client.setQueryData(['daily-rewards','stale-test'],status);
  let resolve!:(value:DailyRewardStatus)=>void;
  mocks.load.mockReturnValue(new Promise(r=>{resolve=r;}));
  render(<QueryClientProvider client={client}><DailyRewards userId="stale-test" lang="en" onBalance={()=>{}}/></QueryClientProvider>);
  expect(screen.queryByRole('dialog')).toBeNull();
  await act(async()=>resolve(done));
  expect(screen.queryByRole('dialog')).toBeNull();
 });
 it('offers the next day after a same-page dismissal and refreshes a balance claimed in another tab',async()=>{
  const client=new QueryClient({defaultOptions:{queries:{retry:false}}});const balance=vi.fn();
  render(<QueryClientProvider client={client}><DailyRewards userId="cross-tab-test" lang="en" onBalance={balance}/></QueryClientProvider>);
  await screen.findByRole('dialog');fireEvent.click(screen.getByRole('button',{name:'Close daily rewards'}));
  mocks.load.mockResolvedValue(done);
  await act(async()=>{window.dispatchEvent(new StorageEvent('storage',{key:'vetoschool:daily-reward-claimed:cross-tab-test'}));});
  await waitFor(()=>expect(balance).toHaveBeenCalledWith(done));
  expect(screen.queryByRole('dialog')).toBeNull();
  mocks.load.mockResolvedValue({...status,server_day:'2026-12-02',auto_open:false});
  await act(async()=>{await client.refetchQueries({queryKey:['daily-rewards','cross-tab-test']});});
  await screen.findByRole('dialog');
 });
 it('closes after the success effect has time to finish',async()=>{
  vi.useFakeTimers();mocks.claim.mockResolvedValue(done);const close=vi.fn();
  render(<RewardDialog lang="ru" status={status} loading={false} loadError={false} onClose={close} onRetry={()=>{}} onUpdate={()=>{}}/>);
  await act(async()=>{fireEvent.click(screen.getByRole('button',{name:'Забрать 5 звёзд'}));});
  expect(mocks.play).toHaveBeenCalledTimes(1);
  await act(async()=>{vi.advanceTimersByTime(3000);});expect(close).not.toHaveBeenCalled();
  await act(async()=>{vi.advanceTimersByTime(200);});expect(close).toHaveBeenCalledTimes(1);
 });
 it('disables claims already collected today',()=>{
  render(<RewardDialog lang="ua" status={done} loading={false} loadError={false} onClose={()=>{}} onRetry={()=>{}} onUpdate={()=>{}}/>);
  expect((screen.getByRole('button',{name:'Нагороду отримано!'}) as HTMLButtonElement).disabled).toBe(true);
 });
});
