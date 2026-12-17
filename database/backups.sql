create schema nexo_private;
revoke all on schema nexo_private from public, anon, authenticated;
create table nexo_private.backups(id uuid primary key default gen_random_uuid(),created_at timestamptz not null default now(),payload jsonb not null);
alter table nexo_private.backups enable row level security;
create function nexo_private.snapshot() returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 lock table public.nexo_people,public.nexo_tasks in share mode;
 insert into nexo_private.backups(payload) select jsonb_build_object('version',1,'people',coalesce((select jsonb_agg(p) from public.nexo_people p),'[]'::jsonb),'tasks',coalesce((select jsonb_agg(t) from public.nexo_tasks t),'[]'::jsonb)) returning id into result;
 delete from nexo_private.backups where created_at<now()-interval '30 days';
 return result;
end $$;
revoke all on function nexo_private.snapshot() from public,anon,authenticated;
create function nexo_private.require_admin() returns void language plpgsql security definer set search_path='' as $$
begin if not exists(select 1 from public.nexo_members where user_id=auth.uid() and active and role='admin') then raise exception 'Acceso denegado';end if;end $$;
revoke all on function nexo_private.require_admin() from public,anon,authenticated;
create function public.nexo_backup_create() returns uuid language plpgsql security definer set search_path='' as $$ begin perform nexo_private.require_admin();return nexo_private.snapshot();end $$;
create function public.nexo_backup_list() returns table(id uuid,created_at timestamptz) language plpgsql security definer set search_path='' as $$ begin perform nexo_private.require_admin();return query select b.id,b.created_at from nexo_private.backups b order by b.created_at desc limit 100;end $$;
create function public.nexo_backup_download(backup_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$ declare result jsonb;begin perform nexo_private.require_admin();select payload into strict result from nexo_private.backups where id=backup_id;return result;end $$;
create function public.nexo_backup_restore(backup_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare data jsonb;
begin perform nexo_private.require_admin();
 lock table public.nexo_people,public.nexo_tasks in exclusive mode;
 select payload into strict data from nexo_private.backups where id=backup_id;
 perform nexo_private.snapshot();
 delete from public.nexo_people where id is not null;delete from public.nexo_tasks where id is not null;
 insert into public.nexo_people select * from jsonb_populate_recordset(null::public.nexo_people,data->'people');
 insert into public.nexo_tasks select * from jsonb_populate_recordset(null::public.nexo_tasks,data->'tasks');
end $$;
revoke all on function public.nexo_backup_create(),public.nexo_backup_list(),public.nexo_backup_download(uuid),public.nexo_backup_restore(uuid) from public,anon;
grant execute on function public.nexo_backup_create(),public.nexo_backup_list(),public.nexo_backup_download(uuid),public.nexo_backup_restore(uuid) to authenticated;
create extension if not exists pg_cron;
select cron.schedule('nexo-daily-backup','0 7 * * *','select nexo_private.snapshot()');
select nexo_private.snapshot();
