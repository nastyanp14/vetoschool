-- Daily rewards use the existing profiles star economy. No client-supplied date/amount.
CREATE TABLE public.daily_reward_progress (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_claim_date date,
  cycle_day smallint NOT NULL DEFAULT 0 CHECK (cycle_day BETWEEN 0 AND 7),
  current_streak integer NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  longest_streak integer NOT NULL DEFAULT 0 CHECK (longest_streak >= current_streak),
  completed_cycles integer NOT NULL DEFAULT 0 CHECK (completed_cycles >= 0),
  last_presented_date date
);
CREATE TABLE public.daily_reward_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  claim_date date NOT NULL,
  cycle_day smallint NOT NULL CHECK (cycle_day BETWEEN 1 AND 7),
  stars integer NOT NULL,
  streak integer NOT NULL CHECK (streak > 0),
  balance_after integer NOT NULL,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, claim_date),
  CHECK (stars = (ARRAY[5,5,10,10,15,15,25])[cycle_day])
);
COMMENT ON TABLE public.daily_reward_claims IS 'Immutable daily reward audit; stars are credited to profiles.star_balance, not a separate currency.';
ALTER TABLE public.daily_reward_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_reward_claims ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.daily_reward_progress, public.daily_reward_claims FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.daily_reward_progress, public.daily_reward_claims TO authenticated;
GRANT ALL ON public.daily_reward_progress, public.daily_reward_claims TO service_role;
CREATE POLICY daily_reward_progress_read_self ON public.daily_reward_progress FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY daily_reward_claims_read_self ON public.daily_reward_claims FOR SELECT TO authenticated USING (user_id = auth.uid());

-- A private formatter keeps status and claim responses identical. Never exposed as an RPC.
CREATE FUNCTION private.daily_reward_status(_uid uuid, _today date) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
 SELECT jsonb_build_object(
   'server_day', _today, 'timezone', 'Europe/Kyiv',
   'next_reset_at', ((_today + 1)::timestamp AT TIME ZONE 'Europe/Kyiv'),
   'claimed_today', coalesce(p.last_claim_date = _today, false),
   'cycle_day', CASE WHEN p.last_claim_date = _today THEN p.cycle_day
                     WHEN p.last_claim_date = _today - 1 THEN p.cycle_day % 7 + 1 ELSE 1 END,
   'current_streak', CASE WHEN p.last_claim_date >= _today - 1 THEN p.current_streak ELSE 0 END,
   'longest_streak', coalesce(p.longest_streak, 0),
   'completed_cycles', coalesce(p.completed_cycles, 0),
   'star_balance', coalesce(pr.star_balance, 0),
   'total_earned', coalesce(pr.total_stars_earned, 0),
   'awarded', false,
   'auto_open', false
 ) FROM public.profiles pr LEFT JOIN public.daily_reward_progress p ON p.user_id = pr.id WHERE pr.id = _uid;
$$;
REVOKE ALL ON FUNCTION private.daily_reward_status(uuid, date) FROM PUBLIC, anon, authenticated;

-- Called on dashboard entry. Atomically reserves today's automatic presentation
-- across reloads, devices and tabs. Closing requires no network request.
CREATE FUNCTION public.get_daily_reward_status(_present boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE uid uuid := auth.uid(); today date := (clock_timestamp() AT TIME ZONE 'Europe/Kyiv')::date;
  should_open boolean := false; result jsonb;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = uid AND role = 'student') THEN
    RAISE EXCEPTION 'Student account required' USING ERRCODE = '42501';
  END IF;
  IF _present THEN
    -- Same lock ordering as claim and shop; no new currency or lock namespace.
    PERFORM 1 FROM public.profiles WHERE id = uid FOR UPDATE;
    today := (clock_timestamp() AT TIME ZONE 'Europe/Kyiv')::date;
    INSERT INTO public.daily_reward_progress(user_id) VALUES(uid) ON CONFLICT DO NOTHING;
    UPDATE public.daily_reward_progress SET last_presented_date = today
      WHERE user_id = uid AND last_claim_date IS DISTINCT FROM today
      AND last_presented_date IS DISTINCT FROM today;
    should_open := FOUND;
  END IF;
  result := private.daily_reward_status(uid, today);
  RETURN result || jsonb_build_object('auto_open', should_open);
END;
$$;
REVOKE ALL ON FUNCTION public.get_daily_reward_status(boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_daily_reward_status(boolean) TO authenticated;

CREATE FUNCTION public.claim_daily_reward() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE uid uuid := auth.uid(); today date; progress public.daily_reward_progress%ROWTYPE;
  day_number integer; streak integer; amount integer; balance integer; old_flag text;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = uid AND role = 'student') THEN
    RAISE EXCEPTION 'Student account required' USING ERRCODE = '42501';
  END IF;
  PERFORM 1 FROM public.profiles WHERE id = uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profile not found'; END IF;
  -- Resolve the day after waiting for the lock, including requests across midnight.
  today := (clock_timestamp() AT TIME ZONE 'Europe/Kyiv')::date;
  INSERT INTO public.daily_reward_progress(user_id) VALUES(uid) ON CONFLICT DO NOTHING;
  SELECT * INTO progress FROM public.daily_reward_progress WHERE user_id = uid FOR UPDATE;
  IF progress.last_claim_date = today THEN RETURN private.daily_reward_status(uid, today); END IF;
  day_number := CASE WHEN progress.last_claim_date = today - 1 THEN progress.cycle_day % 7 + 1 ELSE 1 END;
  streak := CASE WHEN progress.last_claim_date = today - 1 THEN progress.current_streak + 1 ELSE 1 END;
  amount := (ARRAY[5,5,10,10,15,15,25])[day_number];
  old_flag := current_setting('app.stars_rpc', true);
  PERFORM set_config('app.stars_rpc', 'on', true);
  UPDATE public.profiles SET star_balance = coalesce(star_balance, 0) + amount,
    total_stars_earned = coalesce(total_stars_earned, 0) + amount
    WHERE id = uid RETURNING star_balance INTO balance;
  PERFORM set_config('app.stars_rpc', coalesce(old_flag, ''), true);
  -- Deliberately no pending_celebration: this modal owns its celebration.
  INSERT INTO public.daily_reward_claims(user_id, claim_date, cycle_day, stars, streak, balance_after)
    VALUES(uid, today, day_number, amount, streak, balance);
  UPDATE public.daily_reward_progress SET last_claim_date = today, cycle_day = day_number,
    current_streak = streak, longest_streak = greatest(longest_streak, streak),
    completed_cycles = completed_cycles + CASE WHEN day_number = 7 THEN 1 ELSE 0 END,
    last_presented_date = today WHERE user_id = uid;
  RETURN private.daily_reward_status(uid, today) || jsonb_build_object('awarded', true);
END;
$$;
REVOKE ALL ON FUNCTION public.claim_daily_reward() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_daily_reward() TO authenticated;

NOTIFY pgrst, 'reload schema';
