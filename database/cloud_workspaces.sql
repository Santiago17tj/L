-- Separate cloud spaces. Existing organization data and RPCs are untouched.
create table public.nexo_cloud_spaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id),
  name text not null check (char_length(trim(name)) between 2 and 80)
);
create table public.nexo_cloud_teams (like public.nexo_teams including defaults including constraints);
alter table public.nexo_cloud_teams
  add column space_id uuid not null references public.nexo_cloud_spaces(id) on delete cascade,
  add primary key(id), add unique(space_id,name), add unique(space_id,id);
create table public.nexo_cloud_zones (like public.nexo_zones including defaults including constraints);
alter table public.nexo_cloud_zones
  add column space_id uuid not null references public.nexo_cloud_spaces(id) on delete cascade,
  add primary key(space_id,name);
create table public.nexo_cloud_members (
  space_id uuid not null references public.nexo_cloud_spaces(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  display_name text not null check (char_length(trim(display_name)) between 2 and 100),
  role text not null check (role in ('admin','coordinator','operator','reader')),
  team_id uuid,
  primary key(space_id,user_id),
  foreign key(space_id,team_id) references public.nexo_cloud_teams(space_id,id) on delete set null (team_id)
);
create index nexo_cloud_members_user on public.nexo_cloud_members(user_id,space_id);
create index nexo_cloud_members_team on public.nexo_cloud_members(space_id,team_id);
create table public.nexo_cloud_people (like public.nexo_people including defaults including constraints);
alter table public.nexo_cloud_people
  add column space_id uuid not null,
  add primary key(id),
  add foreign key(space_id,team) references public.nexo_cloud_teams(space_id,name) on update cascade,
  add foreign key(space_id,zone) references public.nexo_cloud_zones(space_id,name);
create unique index nexo_cloud_people_unique_email on public.nexo_cloud_people(space_id,team,lower(email));
create index nexo_cloud_people_zone on public.nexo_cloud_people(space_id,zone);
create table public.nexo_cloud_tasks (like public.nexo_tasks including defaults including constraints);
alter table public.nexo_cloud_tasks
  add column space_id uuid not null,
  add primary key(id),
  add foreign key(space_id,team) references public.nexo_cloud_teams(space_id,name) on update cascade,
  add foreign key(space_id,assignee_id) references public.nexo_cloud_members(space_id,user_id) on delete set null (assignee_id);
create index nexo_cloud_tasks_team on public.nexo_cloud_tasks(space_id,team);
create index nexo_cloud_tasks_assignee on public.nexo_cloud_tasks(space_id,assignee_id);
create table public.nexo_cloud_audit (
  id bigint generated always as identity primary key,
  space_id uuid not null references public.nexo_cloud_spaces(id) on delete cascade,
  occurred_at timestamptz not null default now(),
  actor_name text not null,
  entity text not null,
  record_id text not null,
  action text not null,
  team text,
  changed_fields text[] not null default '{}'
);
create index nexo_cloud_audit_recent on public.nexo_cloud_audit(space_id,id desc);
create table nexo_private.cloud_invites (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null,
  team_id uuid not null,
  role text not null check (role in ('coordinator','operator','reader')),
  token_hash bytea not null unique,
  expires_at timestamptz not null default (now()+interval '7 days'),
  accepted_by uuid,
  revoked boolean not null default false,
  foreign key(space_id,team_id) references public.nexo_cloud_teams(space_id,id) on delete cascade
);
alter table nexo_private.cloud_invites enable row level security;
create index nexo_cloud_invites_space on nexo_private.cloud_invites(space_id,expires_at desc);

create function nexo_private.cloud_role(p_space uuid) returns text
language sql stable security definer set search_path='' as $$
  select role from public.nexo_cloud_members where space_id=p_space and user_id=(select auth.uid());
$$;
create function nexo_private.cloud_team_role(p_space uuid,p_team text) returns text
language sql stable security definer set search_path='' as $$
  select m.role from public.nexo_cloud_members m
  left join public.nexo_cloud_teams t on t.space_id=m.space_id and t.id=m.team_id
  where m.space_id=p_space and m.user_id=(select auth.uid()) and (m.role='admin' or t.name=p_team);
$$;
revoke execute on function nexo_private.cloud_role(uuid),nexo_private.cloud_team_role(uuid,text) from public,anon;
grant execute on function nexo_private.cloud_role(uuid),nexo_private.cloud_team_role(uuid,text) to authenticated;

do $$
declare item text;
begin
  foreach item in array array['spaces','members','teams','zones','people','tasks','audit'] loop
    execute format('alter table public.%I enable row level security','nexo_cloud_'||item);
    execute format('revoke all on public.%I from public,anon,authenticated','nexo_cloud_'||item);
  end loop;
end $$;

grant select on public.nexo_cloud_spaces, public.nexo_cloud_members, public.nexo_cloud_audit to authenticated;
grant select,insert,delete on public.nexo_cloud_people,public.nexo_cloud_tasks,public.nexo_cloud_teams,public.nexo_cloud_zones to authenticated;
-- Tenant keys and primary keys are write-once from the Data API.
grant update(name,phone,email,zone,team,status,consent,consent_at,consent_purpose) on public.nexo_cloud_people to authenticated;
grant update(name,category,team,due,status,priority,assignee_id) on public.nexo_cloud_tasks to authenticated;
grant update(name,description) on public.nexo_cloud_teams to authenticated;
grant update(name,municipality,lat,lon,radius) on public.nexo_cloud_zones to authenticated;

create policy cloud_space_read on public.nexo_cloud_spaces for select to authenticated
  using (nexo_private.cloud_role(id) is not null);
create policy cloud_member_read on public.nexo_cloud_members for select to authenticated
  using (user_id=(select auth.uid()) or nexo_private.cloud_role(space_id)='admin');
create policy cloud_team_read on public.nexo_cloud_teams for select to authenticated
  using (nexo_private.cloud_team_role(space_id,name) is not null);
create policy cloud_team_admin on public.nexo_cloud_teams for all to authenticated
  using (nexo_private.cloud_role(space_id)='admin') with check (nexo_private.cloud_role(space_id)='admin');
create policy cloud_zone_read on public.nexo_cloud_zones for select to authenticated
  using (nexo_private.cloud_role(space_id) is not null);
create policy cloud_zone_admin on public.nexo_cloud_zones for all to authenticated
  using (nexo_private.cloud_role(space_id)='admin') with check (nexo_private.cloud_role(space_id)='admin');
create policy cloud_audit_read on public.nexo_cloud_audit for select to authenticated
  using (nexo_private.cloud_role(space_id)='admin' or nexo_private.cloud_team_role(space_id,team)='coordinator');

do $$
declare item text;
begin
  foreach item in array array['nexo_cloud_people','nexo_cloud_tasks'] loop
    execute format('create policy cloud_read on public.%I for select to authenticated using(nexo_private.cloud_team_role(space_id,team) is not null)',item);
    execute format('create policy cloud_insert on public.%I for insert to authenticated with check(nexo_private.cloud_team_role(space_id,team) in (''admin'',''coordinator'',''operator''))',item);
    execute format('create policy cloud_update on public.%I for update to authenticated using(nexo_private.cloud_team_role(space_id,team) in (''admin'',''coordinator'',''operator'')) with check(nexo_private.cloud_team_role(space_id,team) in (''admin'',''coordinator'',''operator''))',item);
    execute format('create policy cloud_delete on public.%I for delete to authenticated using(nexo_private.cloud_team_role(space_id,team) in (''admin'',''coordinator''))',item);
  end loop;
end $$;

create trigger cloud_person_stamp before update on public.nexo_cloud_people
  for each row execute function nexo_private.person_guard();
create trigger cloud_task_stamp before update on public.nexo_cloud_tasks
  for each row execute function nexo_private.person_guard();

create function nexo_private.cloud_assignment() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.assignee_id is not null and not exists (
    select 1 from public.nexo_cloud_members m
    left join public.nexo_cloud_teams t on t.id=m.team_id and t.space_id=m.space_id
    where m.space_id=new.space_id and m.user_id=new.assignee_id and (m.role='admin' or t.name=new.team)
  ) then raise exception 'El responsable debe pertenecer al equipo.'; end if;
  return new;
end $$;
create constraint trigger cloud_assignment after insert or update on public.nexo_cloud_tasks
  deferrable initially deferred for each row execute function nexo_private.cloud_assignment();

create function nexo_private.cloud_audit() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  entry jsonb := case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;
  space uuid := (entry->>'space_id')::uuid;
  actor text;
  fields text[];
  visible_team text := entry->>'team';
begin
  select display_name into actor from public.nexo_cloud_members
    where space_id=space and user_id=(select auth.uid());
  if tg_op='UPDATE' then
    select array_agg(k order by k) into fields
    from jsonb_object_keys(entry) k where k<>'updated_at' and entry->k is distinct from to_jsonb(old)->k;
    if fields is null then return null; end if;
    if (to_jsonb(old)->>'team') is distinct from visible_team then visible_team:=null; end if;
  end if;
  insert into public.nexo_cloud_audit(space_id,actor_name,entity,record_id,action,team,changed_fields)
  values(space,coalesce(actor,'Sistema'),replace(tg_table_name,'nexo_cloud_','nexo_'),
    coalesce(entry->>'id',entry->>'user_id',entry->>'name'),tg_op,visible_team,coalesce(fields,'{}'));
  return null;
end $$;
do $$
declare item text;
begin
  foreach item in array array['people','tasks','teams','zones','members'] loop
    execute format('create trigger cloud_audit after insert or update or delete on public.%I for each row execute function nexo_private.cloud_audit()','nexo_cloud_'||item);
  end loop;
end $$;

create function nexo_private.cloud_create(p_name text,p_display text) returns uuid
language plpgsql security definer set search_path='' as $$
declare owner uuid := auth.uid(); space uuid;
begin
  if owner is null then raise exception 'Inicia sesión.'; end if;
  insert into public.nexo_cloud_spaces(owner_id,name) values(owner,trim(p_name))
    on conflict(owner_id) do nothing returning id into space;
  if space is null then
    select id into strict space from public.nexo_cloud_spaces where owner_id=owner;
    return space;
  end if;
  insert into public.nexo_cloud_members values(space,owner,trim(p_display),'admin',null);
  insert into public.nexo_cloud_teams(space_id,name) values(space,'General');
  insert into public.nexo_cloud_zones(space_id,name) values(space,'General');
  return space;
end $$;

create function nexo_private.cloud_directory(p_space uuid)
returns table(user_id uuid,display_name text,role text,active boolean,teams text[])
language sql stable security definer set search_path='' as $$
  select m.user_id,m.display_name,m.role,true,
    case when t.name is null then array[]::text[] else array[t.name] end
  from public.nexo_cloud_members m left join public.nexo_cloud_teams t on (t.space_id,t.id)=(m.space_id,m.team_id)
  where m.space_id=p_space and nexo_private.cloud_role(p_space) is not null
    and (m.role='admin' or nexo_private.cloud_role(p_space)='admin'
      or nexo_private.cloud_team_role(p_space,t.name) is not null)
  order by m.display_name,m.user_id;
$$;

create function nexo_private.cloud_invite_create(p_space uuid,p_team uuid,p_role text) returns text
language plpgsql security definer set search_path='' as $$
declare token text := encode(extensions.gen_random_bytes(32),'hex');
begin
  if nexo_private.cloud_role(p_space) is distinct from 'admin' then raise exception 'Solo el titular puede invitar.'; end if;
  perform 1 from public.nexo_cloud_spaces where id=p_space for update;
  if (select count(*) from nexo_private.cloud_invites where space_id=p_space and expires_at>now() and not revoked and accepted_by is null)>=100
  then raise exception 'Hay demasiadas invitaciones pendientes.'; end if;
  insert into nexo_private.cloud_invites(space_id,team_id,role,token_hash)
  values(p_space,p_team,p_role,sha256(convert_to(token,'UTF8')));
  return token;
end $$;

create function nexo_private.cloud_invites(p_space uuid) returns table(id uuid,team text,role text,expires_at timestamptz)
language sql stable security definer set search_path='' as $$
  select i.id,t.name,i.role,i.expires_at from nexo_private.cloud_invites i
  join public.nexo_cloud_teams t on (t.space_id,t.id)=(i.space_id,i.team_id)
  where i.space_id=p_space and nexo_private.cloud_role(p_space)='admin'
    and not i.revoked and i.expires_at>now() and i.accepted_by is null order by i.expires_at desc;
$$;
create function nexo_private.cloud_invite_revoke(p_space uuid,p_invite uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if nexo_private.cloud_role(p_space) is distinct from 'admin' then raise exception 'Solo el titular puede revocar.'; end if;
  update nexo_private.cloud_invites set revoked=true where id=p_invite and space_id=p_space and accepted_by is null;
end $$;
create function nexo_private.cloud_invite_preview(p_token text) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('space',s.name,'team',t.name,'role',i.role)
  from nexo_private.cloud_invites i join public.nexo_cloud_spaces s on s.id=i.space_id
  join public.nexo_cloud_teams t on (t.space_id,t.id)=(i.space_id,i.team_id)
  where (select auth.uid()) is not null and p_token ~ '^[a-f0-9]{64}$'
    and i.token_hash=sha256(convert_to(p_token,'UTF8')) and not i.revoked and i.expires_at>now() and i.accepted_by is null;
$$;
create function nexo_private.cloud_invite_accept(p_token text,p_display text) returns uuid
language plpgsql security definer set search_path='' as $$
declare invite nexo_private.cloud_invites; recipient uuid := auth.uid();
begin
  if recipient is null or p_token is null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'Invitación inválida.'; end if;
  select * into invite from nexo_private.cloud_invites where token_hash=sha256(convert_to(p_token,'UTF8')) for update;
  if not found or invite.revoked or invite.expires_at<=now() then raise exception 'La invitación venció o fue revocada.'; end if;
  if invite.accepted_by=recipient and exists(select 1 from public.nexo_cloud_members where space_id=invite.space_id and user_id=recipient) then return invite.space_id; end if;
  if invite.accepted_by is not null then raise exception 'La invitación ya fue utilizada.'; end if;
  if exists(select 1 from public.nexo_cloud_members where space_id=invite.space_id and user_id=recipient) then return invite.space_id; end if;
  insert into public.nexo_cloud_members(space_id,user_id,display_name,role,team_id)
  values(invite.space_id,recipient,trim(p_display),invite.role,invite.team_id)
  on conflict(space_id,user_id) do nothing;
  if found then update nexo_private.cloud_invites set accepted_by=recipient where id=invite.id; end if;
  return invite.space_id;
end $$;
create function nexo_private.cloud_member_remove(p_space uuid,p_user uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if nexo_private.cloud_role(p_space) is distinct from 'admin' or p_user=(select auth.uid())
  then raise exception 'No puedes retirar este acceso.'; end if;
  delete from public.nexo_cloud_members where space_id=p_space and user_id=p_user and role<>'admin';
end $$;

create function public.nexo_cloud_create(p_name text,p_display text) returns uuid
language sql security invoker set search_path='' as $$select nexo_private.cloud_create(p_name,p_display)$$;
create function public.nexo_cloud_directory(p_space uuid)
returns table(user_id uuid,display_name text,role text,active boolean,teams text[])
language sql stable security invoker set search_path='' as $$select * from nexo_private.cloud_directory(p_space)$$;
create function public.nexo_cloud_invite_create(p_space uuid,p_team uuid,p_role text) returns text
language sql security invoker set search_path='' as $$select nexo_private.cloud_invite_create(p_space,p_team,p_role)$$;
create function public.nexo_cloud_invites(p_space uuid) returns table(id uuid,team text,role text,expires_at timestamptz)
language sql stable security invoker set search_path='' as $$select * from nexo_private.cloud_invites(p_space)$$;
create function public.nexo_cloud_invite_revoke(p_space uuid,p_invite uuid) returns void
language sql security invoker set search_path='' as $$select nexo_private.cloud_invite_revoke(p_space,p_invite)$$;
create function public.nexo_cloud_invite_preview(p_token text) returns jsonb
language sql stable security invoker set search_path='' as $$select nexo_private.cloud_invite_preview(p_token)$$;
create function public.nexo_cloud_invite_accept(p_token text,p_display text) returns uuid
language sql security invoker set search_path='' as $$select nexo_private.cloud_invite_accept(p_token,p_display)$$;
create function public.nexo_cloud_member_remove(p_space uuid,p_user uuid) returns void
language sql security invoker set search_path='' as $$select nexo_private.cloud_member_remove(p_space,p_user)$$;

do $$
declare fn record;
begin
  for fn in select p.oid::regprocedure as signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where (n.nspname='public' and p.proname like 'nexo_cloud_%')
       or (n.nspname='nexo_private' and p.proname like 'cloud_%')
  loop
    execute format('revoke execute on function %s from public,anon,authenticated',fn.signature);
    if fn.signature::text not like '%cloud_audit()' and fn.signature::text not like '%cloud_assignment()' then
      execute format('grant execute on function %s to authenticated',fn.signature);
    end if;
  end loop;
end $$;

create table nexo_private.cloud_signup_quota(
  window_start timestamptz primary key,
  attempts integer not null
);
alter table nexo_private.cloud_signup_quota enable row level security;
create function public.nexo_cloud_signup_slot() returns boolean
language plpgsql security definer set search_path='' as $$
declare attempts_used integer;
begin
  insert into nexo_private.cloud_signup_quota as quota values(date_trunc('hour',now()),1)
    on conflict(window_start) do update set attempts=quota.attempts+1 where quota.attempts<100
    returning attempts into attempts_used;
  delete from nexo_private.cloud_signup_quota where window_start<now()-interval '2 hours';
  return attempts_used is not null;
end $$;
revoke execute on function public.nexo_cloud_signup_slot() from public,anon,authenticated;
grant execute on function public.nexo_cloud_signup_slot() to service_role;
