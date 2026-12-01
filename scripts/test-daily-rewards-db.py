"""Isolated PostgreSQL tests: real RPCs, RLS, star trigger and concurrent claims."""
import os, pathlib, subprocess, tempfile, concurrent.futures
root=pathlib.Path(__file__).resolve().parents[1]
bin=pathlib.Path(os.environ.get('REWARDS_PG_BIN','/opt/homebrew/opt/postgresql@18/bin'))
with tempfile.TemporaryDirectory(prefix='vetoschool-rewards-',dir='/private/tmp') as temp:
 env={**os.environ,'PATH':str(bin)+os.pathsep+os.environ['PATH'],'PGHOST':temp,'PGPORT':'55449','PGUSER':'postgres','PGDATABASE':'postgres'}
 def run(args,**kw):return subprocess.run(args,env=env,cwd=root,check=True,**kw)
 def sql(query):return run(['psql','-XAt','-v','ON_ERROR_STOP=1','-c',query],capture_output=True,text=True).stdout.strip()
 uid='00000000-0000-0000-0000-000000000001'
 other='00000000-0000-0000-0000-000000000002'
 def claim():return sql(f"SET ROLE authenticated; SET request.jwt.claim.sub='{uid}'; SELECT claim_daily_reward();")
 run([str(bin/'initdb'),'-D',temp+'/data','-A','trust','-U','postgres'],stdout=subprocess.DEVNULL)
 run([str(bin/'pg_ctl'),'-D',temp+'/data','-l',temp+'/postgres.log','-o',f"-p 55449 -k {temp} -h ''",'start'],stdout=subprocess.DEVNULL)
 try:
  sql('''CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN;
   CREATE SCHEMA auth; CREATE SCHEMA private;
   GRANT USAGE ON SCHEMA public,private,auth TO authenticated;
   CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
   CREATE TABLE profiles(id uuid PRIMARY KEY,star_balance integer DEFAULT 0,total_stars_earned integer DEFAULT 0,pending_celebration integer DEFAULT 0,avatar_id text);
   CREATE TABLE user_roles(user_id uuid REFERENCES profiles,role text);
   CREATE FUNCTION private.is_admin(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
  ''')
  # Use the actual production star protection trigger (not a permissive test stub).
  import re
  source=(root/'supabase/migrations/20260805155121_4a409e23-b0d2-4deb-89d6-bfca3601c6a3.sql').read_text()
  trigger=re.search(r'CREATE OR REPLACE FUNCTION public.prevent_star_economy_self_update\(\).*?REVOKE EXECUTE ON FUNCTION public.prevent_star_economy_self_update\(\) FROM anon, authenticated;',source,re.S).group()
  sql(trigger)
  run(['psql','-X','-v','ON_ERROR_STOP=1','-f','supabase/migrations/20261201030000_student_daily_rewards.sql'],stdout=subprocess.DEVNULL)
  sql(f"INSERT INTO profiles(id,star_balance,total_stars_earned) VALUES('{uid}',20,20),('{other}',0,0); INSERT INTO user_roles VALUES('{uid}','student'),('{other}','teacher');")
  def denied(query):
   try:sql(query)
   except subprocess.CalledProcessError:return
   raise AssertionError('Expected denied request: '+query)
  denied('SET ROLE anon; SELECT claim_daily_reward();')
  denied('SET ROLE authenticated; SELECT claim_daily_reward();')
  denied(f"SET ROLE authenticated; SET request.jwt.claim.sub='{other}'; SELECT claim_daily_reward();")
  prefix=f"SET ROLE authenticated; SET request.jwt.claim.sub='{uid}'; "
  import json
  status=lambda present=False: json.loads(sql(prefix+f'SELECT get_daily_reward_status({str(present).lower()});').splitlines()[-1])
  assert status(True)['auto_open'] is True
  assert status(True)['auto_open'] is False
  with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
   results=list(pool.map(lambda _:json.loads(claim().splitlines()[-1]),range(12)))
  assert sum(r['awarded'] for r in results)==1
  assert sql('SELECT star_balance FROM profiles ORDER BY id LIMIT 1')=='25'
  assert sql('SELECT count(*) FROM daily_reward_claims')=='1'
  assert sql('SELECT pending_celebration FROM profiles ORDER BY id LIMIT 1')=='0'
  denied(prefix+f"UPDATE daily_reward_progress SET current_streak=999 WHERE user_id='{uid}';")
  denied(prefix+f"INSERT INTO daily_reward_claims(user_id,claim_date,cycle_day,stars,streak,balance_after) VALUES('{uid}',current_date,7,25,1,1);")
  denied(prefix+"SELECT private.daily_reward_status(auth.uid(),current_date);")
  assert sql(f"SET ROLE authenticated; SET request.jwt.claim.sub='{other}'; SELECT count(*) FROM daily_reward_claims;").splitlines()[-1]=='0'
  # Walk the real claim RPC across seven consecutive calendar days. Only fixtures
  # move previous records; server time remains authoritative throughout.
  for day,amount in [(2,5),(3,10),(4,10),(5,15),(6,15),(7,25),(1,5)]:
   sql("UPDATE daily_reward_claims SET claim_date=claim_date-1; UPDATE daily_reward_progress SET last_claim_date=last_claim_date-1;")
   r=json.loads(claim().splitlines()[-1]); assert r['cycle_day']==day and r['awarded']
   assert int(sql('SELECT stars FROM daily_reward_claims ORDER BY claim_date DESC LIMIT 1'))==amount
  assert r['current_streak']==8 and r['completed_cycles']==1 and r['longest_streak']==8
  assert r['star_balance']==110 # initial 20 + 85 + next cycle 5
  # A skipped day resets the next cycle, without deducting stars or longest streak.
  sql("UPDATE daily_reward_claims SET claim_date=claim_date-3; UPDATE daily_reward_progress SET last_claim_date=last_claim_date-3;")
  assert status()['current_streak']==0 and status()['cycle_day']==1
  r=json.loads(claim().splitlines()[-1]); assert r['cycle_day']==1 and r['current_streak']==1 and r['longest_streak']==8 and r['star_balance']==115
  assert r['timezone']=='Europe/Kyiv'
  # Trigger must be protected again after the RPC in the SAME transaction.
  sql('GRANT UPDATE,SELECT ON profiles TO authenticated;')
  denied('BEGIN; '+prefix+"SELECT claim_daily_reward(); UPDATE profiles SET star_balance=999; COMMIT;")
  assert status()['star_balance']==115
  assert sql("SELECT ((timestamptz '2026-03-29 21:30:00+00' AT TIME ZONE 'Europe/Kyiv')::date)::text")=='2026-03-30'
  assert sql("SELECT ((timestamptz '2026-10-25 22:30:00+00' AT TIME ZONE 'Europe/Kyiv')::date)::text")=='2026-10-26'
  print('PASS: authorization, RLS, audit, 12 concurrent claims, 85-star cycle, wrap, skip, streak, trigger restoration, Kyiv DST')
 finally:
  run([str(bin/'pg_ctl'),'-D',temp+'/data','-m','fast','stop'],stdout=subprocess.DEVNULL)
