begin;
create function pg_temp.assert_recovery(ok boolean,message text) returns void language plpgsql as $$
begin if ok is not true then raise exception 'Failed: %',message;end if;end $$;
insert into auth.users(id,email) values
 ('21ba7239-3d99-49a9-a47a-d2332d762020','recovery-fixture@cuentas.nexo.invalid'),
 ('21ba7239-3d99-49a9-a47a-d2332d762021','other-recovery-fixture@cuentas.nexo.invalid');
set local role service_role;
select set_config('test.recovery_token',public.nexo_recovery_prepare('21ba7239-3d99-49a9-a47a-d2332d762020','mailbox@example.test'),true);
select pg_temp.assert_recovery(public.nexo_recovery_account('recovery-fixture@cuentas.nexo.invalid','mailbox@example.test') is null,'pending mailbox cannot recover');
select pg_temp.assert_recovery(not public.nexo_recovery_verify('21ba7239-3d99-49a9-a47a-d2332d762021',current_setting('test.recovery_token')),'confirmation belongs to a single user');
select pg_temp.assert_recovery(public.nexo_recovery_verify('21ba7239-3d99-49a9-a47a-d2332d762020',current_setting('test.recovery_token')),'confirmation succeeds');
select pg_temp.assert_recovery(not public.nexo_recovery_verify('21ba7239-3d99-49a9-a47a-d2332d762020',current_setting('test.recovery_token')),'confirmation is single use');
select pg_temp.assert_recovery(public.nexo_recovery_account('recovery-fixture@cuentas.nexo.invalid','mailbox@example.test')->>'id'='21ba7239-3d99-49a9-a47a-d2332d762020','verified address resolves only to linked account');
select pg_temp.assert_recovery(public.nexo_recovery_account('other-recovery-fixture@cuentas.nexo.invalid','mailbox@example.test') is null,'unrelated account denied');
select pg_temp.assert_recovery(public.nexo_recovery_slot('test-slot',600,1) and not public.nexo_recovery_slot('test-slot',600,1),'rate limit accepted once');
reset role;
set local role authenticated;
do $$ begin
  perform public.nexo_recovery_status('21ba7239-3d99-49a9-a47a-d2332d762020');
  raise exception 'Expected denial for authenticated';
exception when insufficient_privilege then null; end $$;
reset role;
set local role anon;
do $$ begin
  perform public.nexo_recovery_account('recovery-fixture@cuentas.nexo.invalid','mailbox@example.test');
  raise exception 'Expected denial for anon';
exception when insufficient_privilege then null; end $$;
rollback;
select 'Recovery proof, ownership, single use, rate limits and RPC isolation passed' as result;
