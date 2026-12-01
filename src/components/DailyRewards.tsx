import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Loader2, X } from 'lucide-react';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { claimDailyReward, dailyCardState, dailyClaimLabel, dailyStreakLabel, DAILY_REWARDS, loadDailyRewardStatus, type DailyRewardStatus } from '@/lib/dailyRewards';
import { t, type Lang } from '@/lib/i18n';
import { useDailyRewardSounds } from '@/hooks/useDailyRewardSounds';
import './DailyRewards.css';

const ART = '/daily-rewards/';
const STAR = '/dashboard/rating-user-star.png';
export default function DailyRewards({ userId, lang, onBalance }: {
  userId: string; lang: Lang; onBalance: (status: DailyRewardStatus) => void;
}) {
  const client = useQueryClient();
  const queryKey = ['daily-rewards', userId];
  const [open, setOpen] = useState(false);
  // Dismiss only this page visit. A reload must offer an unclaimed reward again.
  const presentedDay = useRef<string>();
  const balanceHandler = useRef(onBalance);
  balanceHandler.current = onBalance;
  const { data, isFetching, error, refetch } = useQuery({
    queryKey, queryFn: () => loadDailyRewardStatus(), staleTime: 0,
    retry: 1, refetchOnWindowFocus: true,
  });
  useEffect(() => {
    if (!data || isFetching || data.claimed_today || error || presentedDay.current === data.server_day) return;
    presentedDay.current = data.server_day;
    setOpen(true);
  }, [data, error, isFetching]);
  useEffect(() => {
    if (data) balanceHandler.current(data);
  }, [data]);
  useEffect(() => {
    if (!data) return;
    // Timer only schedules a server refresh; it never grants client-side eligibility.
    const delay = Math.max(1000, Date.parse(data.next_reset_at) - Date.now() + 300);
    const timer = window.setTimeout(() => { void refetch(); }, Math.min(delay, 86_400_000));
    return () => window.clearTimeout(timer);
  }, [data, refetch]);
  useEffect(() => {
    const refresh = (event: StorageEvent) => {
      if (event.key === `vetoschool:daily-reward-claimed:${userId}`) {
        void client.invalidateQueries({ queryKey: ['daily-rewards', userId] });
      }
    };
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, [client, userId]);
  const update = useCallback((status: DailyRewardStatus) => {
    client.setQueryData(['daily-rewards', userId], status);
    try { localStorage.setItem(`vetoschool:daily-reward-claimed:${userId}`, `${status.server_day}:${Date.now()}`); } catch { /* optional cross-tab signal */ }
  }, [client, userId]);
  return <>
    {open && <RewardDialog lang={lang} status={data} loading={isFetching} loadError={!!error}
      onRetry={() => { void refetch(); }}
      onClose={() => setOpen(false)} onUpdate={update} />}
  </>;
}

export function RewardDialog({ lang, status, loading, loadError, onRetry, onClose, onUpdate, claimReward = claimDailyReward }: {
  lang: Lang; status?: DailyRewardStatus; loading: boolean; loadError: boolean;
  onRetry: () => void; onClose: () => void; onUpdate: (status: DailyRewardStatus) => void;
  claimReward?: () => Promise<DailyRewardStatus>;
}) {
  const [pending, setPending] = useState(false);
  const [claimError, setClaimError] = useState(false);
  const [celebrationDay, setCelebrationDay] = useState(0);
  const active = useRef(true);
  const busy = useRef(false);
  const timers = useRef<number[]>([]);
  const { play, unlock } = useDailyRewardSounds(true);
  const schedule = (fn: () => void, delay: number) => { if (!active.current) return; timers.current.push(window.setTimeout(() => { if (active.current) fn(); }, delay)); };
  useEffect(() => {
    const scheduled = timers.current;
    return () => { active.current = false; scheduled.forEach(window.clearTimeout); };
  }, []);
  const claim = async () => {
    if (!status || status.claimed_today || busy.current || loadError) return;
    busy.current = true; setPending(true); setClaimError(false); unlock();
    try {
      const result = await claimReward();
      onUpdate(result);
      if (!active.current) return;
      if (!result.awarded) {
        if (result.claimed_today) onClose();
        return;
      }
      setCelebrationDay(result.cycle_day);
      await play();
      schedule(onClose, 3200);
    } catch {
      // The server may have committed before the connection failed. Reconcile first.
      try {
        const recovered = await loadDailyRewardStatus();
        onUpdate(recovered);
        if (active.current) setClaimError(!recovered.claimed_today);
      } catch { if (active.current) setClaimError(true); }
    } finally {
      busy.current = false;
      if (active.current) setPending(false);
    }
  };
  const day = status?.cycle_day ?? 1;
  const amount = DAILY_REWARDS[day - 1];
  const streak = dailyStreakLabel(lang, status?.current_streak ?? 0);
  const streakValueStart = streak.indexOf(':') + 2;
  return <Dialog open onOpenChange={value => { if (!value) onClose(); }}>
    <DialogContent className="daily-rewards-modal" overlayClassName="daily-rewards-overlay" showCloseButton={false}>
      <div className="daily-rewards-scene" aria-hidden="true">
        <img className="daily-rewards-background daily-rewards-background--light" src={`${ART}background.webp`} alt="" />
        <img className="daily-rewards-background daily-rewards-background--dark" src={`${ART}background-dark.webp`} alt="" />
      </div>
      <DialogClose className="daily-rewards-close" aria-label={t(lang, 'daily_close')}><X size={20} /></DialogClose>
      <div className="daily-rewards-body">
        <div className="daily-rewards-heading">
          <DialogTitle>{t(lang, 'daily_title')}</DialogTitle>
          <DialogDescription>{t(lang, 'daily_subtitle')}</DialogDescription>
        </div>
        {!status ? <div className="daily-rewards-placeholder" role="status">
          {loadError ? <><p>{t(lang, 'daily_error')}</p><button type="button" className="daily-rewards-claim" onClick={onRetry}>{t(lang, 'daily_retry')}</button></>
            : <><Loader2 className="animate-spin" />{t(lang, 'daily_loading')}</>}
        </div> : <>
          <ol className="daily-rewards-days">
            {DAILY_REWARDS.map((stars, i) => {
              const state = dailyCardState(status, i + 1);
              const label = t(lang, 'daily_day').replace('{n}', String(i + 1));
              const celebrating = celebrationDay === i + 1;
              return <li key={i} className="daily-rewards-day" data-state={state} data-final={i === 6} data-celebrating={celebrating || undefined}
                aria-current={state === 'available' ? 'step' : undefined}
                aria-label={`${label}, +${stars}, ${t(lang, state === 'received' ? 'daily_received' : state === 'available' ? 'daily_available' : 'daily_future')}`}>
                <span className="daily-rewards-day__label">{label}</span>
                {state === 'received' && <span className="daily-rewards-check"><Check size={13} strokeWidth={3} /></span>}
                <img src={i === 6 ? `${ART}closed-chest.webp` : STAR} alt="" />
                <strong>+{stars}</strong>
                {celebrating && <span className="sr-only" role="status" aria-label={t(lang, 'daily_received')} aria-live="polite" aria-atomic="true">+{stars}</span>}
              </li>;
            })}
          </ol>
          <div className="daily-rewards-actions">
            <button type="button" className="daily-rewards-claim" disabled={pending || status.claimed_today || loadError || loading}
              onClick={() => { void claim(); }}>
              {pending && <Loader2 className="animate-spin" size={18} />}
              {pending ? t(lang, 'daily_claiming') : status.claimed_today ? t(lang, 'daily_received') : dailyClaimLabel(lang, amount)}
            </button>
            <p className="daily-rewards-streak" role="status">{streak.slice(0, streakValueStart)}<strong>{streak.slice(streakValueStart)}</strong></p>
          </div>
          {(claimError || loadError) && <p className="daily-rewards-error" role="alert">{t(lang, 'daily_error')} <button type="button" onClick={onRetry}>{t(lang, 'daily_retry')}</button></p>}
        </>}
      </div>
    </DialogContent>
  </Dialog>;
}
