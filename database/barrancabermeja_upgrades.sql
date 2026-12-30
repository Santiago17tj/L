-- Migración idempotente: Comunas/Barrios, Edad, Confirmación de participación (Sí/Tal vez/No),
-- Categoría libre en actividades y estado Verificada (solo admin/coordinador).
-- Ejecutar una vez en Supabase -> SQL Editor del proyecto Nexo Gestión (fonspjidarhxembwqprh).

-- 1. Nuevos campos en nexo_people y nexo_cloud_people
alter table public.nexo_people
  add column if not exists neighborhood text not null default '' check (char_length(neighborhood) <= 100),
  add column if not exists age smallint check (age is null or age between 14 and 120),
  add column if not exists participation text not null default 'Por confirmar' check (participation in ('Sí', 'Tal vez', 'No', 'Por confirmar'));

create index if not exists nexo_people_participation_idx on public.nexo_people(participation);

alter table public.nexo_cloud_people
  add column if not exists neighborhood text not null default '' check (char_length(neighborhood) <= 100),
  add column if not exists age smallint check (age is null or age between 14 and 120),
  add column if not exists participation text not null default 'Por confirmar' check (participation in ('Sí', 'Tal vez', 'No', 'Por confirmar'));

create index if not exists nexo_cloud_people_participation_idx on public.nexo_cloud_people(space_id, participation);

grant update(neighborhood, age, participation) on public.nexo_cloud_people to authenticated;

-- 2. Categoría libre y estado Verificada en nexo_tasks y nexo_cloud_tasks
do $$
declare
  c record;
begin
  for c in
    select conrelid::regclass as tbl, conname
    from pg_constraint
    where conrelid in ('public.nexo_tasks'::regclass, 'public.nexo_cloud_tasks'::regclass)
      and contype = 'c'
      and (
        pg_get_constraintdef(oid) ~* '\ycategory\y'
        or pg_get_constraintdef(oid) ~* '\ystatus\y'
      )
      and pg_get_constraintdef(oid) !~* 'char_length\(notes\)'
  loop
    execute format('alter table %s drop constraint if exists %I', c.tbl, c.conname);
  end loop;
end $$;

alter table public.nexo_tasks
  alter column category set default '',
  add constraint nexo_tasks_category_len check (char_length(category) <= 80),
  add constraint nexo_tasks_status_check check (status in ('Pendiente', 'En progreso', 'Completada', 'Verificada'));

alter table public.nexo_cloud_tasks
  alter column category set default '',
  add constraint nexo_cloud_tasks_category_len check (char_length(category) <= 80),
  add constraint nexo_cloud_tasks_status_check check (status in ('Pendiente', 'En progreso', 'Completada', 'Verificada'));

-- Guard: solo admin o coordinador pueden marcar una actividad como Verificada
create or replace function nexo_private.task_verify_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'Verificada' and (tg_op = 'INSERT' or old.status is distinct from 'Verificada') then
    if not exists (
      select 1 from public.nexo_members m
      where m.user_id = auth.uid()
        and m.active
        and m.role in ('admin', 'coordinator')
    ) then
      raise exception 'Solo coordinadores o administradores pueden marcar una actividad como Verificada.';
    end if;
  end if;
  return new;
end $$;
revoke all on function nexo_private.task_verify_guard() from public, anon, authenticated;

drop trigger if exists nexo_task_verify_guard on public.nexo_tasks;
create trigger nexo_task_verify_guard
  before insert or update on public.nexo_tasks
  for each row execute function nexo_private.task_verify_guard();

create or replace function nexo_private.cloud_task_verify_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'Verificada' and (tg_op = 'INSERT' or old.status is distinct from 'Verificada') then
    if nexo_private.cloud_team_role(new.space_id, new.team) not in ('admin', 'coordinator') then
      raise exception 'Solo coordinadores o administradores pueden marcar una actividad como Verificada.';
    end if;
  end if;
  return new;
end $$;
revoke all on function nexo_private.cloud_task_verify_guard() from public, anon, authenticated;

drop trigger if exists nexo_cloud_task_verify_guard on public.nexo_cloud_tasks;
create trigger nexo_cloud_task_verify_guard
  before insert or update on public.nexo_cloud_tasks
  for each row execute function nexo_private.cloud_task_verify_guard();

-- 3. Importación masiva con campos opcionales neighborhood, age y participation
create or replace function public.nexo_import_people(p_rows jsonb) returns integer
language plpgsql security invoker set search_path = '' as $$
declare n integer;
begin
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) not between 1 and 500 then
    raise exception 'El lote debe tener entre 1 y 500 registros';
  end if;
  insert into public.nexo_people(
    name, phone, email, zone, neighborhood, age, team, status, participation, consent, consent_at, consent_purpose
  )
  select
    trim(x.name),
    trim(x.phone),
    coalesce(lower(trim(x.email)), ''),
    x.zone,
    coalesce(trim(x.neighborhood), ''),
    x.age,
    x.team,
    coalesce(nullif(trim(x.status), ''), 'Activo'),
    coalesce(nullif(trim(x.participation), ''), 'Por confirmar'),
    x.consent,
    x.consent_at,
    x.consent_purpose
  from jsonb_to_recordset(p_rows) as x(
    name text,
    phone text,
    email text,
    zone text,
    neighborhood text,
    age smallint,
    team text,
    status text,
    participation text,
    consent boolean,
    consent_at timestamptz,
    consent_purpose text
  );
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.nexo_import_people(jsonb) from public, anon;
grant execute on function public.nexo_import_people(jsonb) to authenticated;

create or replace function public.nexo_cloud_import_people(p_space uuid, p_rows jsonb) returns integer
language plpgsql security invoker set search_path = '' as $$
declare n integer;
begin
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) not between 1 and 500 then
    raise exception 'El lote debe tener entre 1 y 500 registros';
  end if;
  insert into public.nexo_cloud_people(
    space_id, name, phone, email, zone, neighborhood, age, team, status, participation, consent, consent_at, consent_purpose
  )
  select
    p_space,
    trim(x.name),
    trim(x.phone),
    coalesce(lower(trim(x.email)), ''),
    x.zone,
    coalesce(trim(x.neighborhood), ''),
    x.age,
    x.team,
    coalesce(nullif(trim(x.status), ''), 'Activo'),
    coalesce(nullif(trim(x.participation), ''), 'Por confirmar'),
    x.consent,
    x.consent_at,
    x.consent_purpose
  from jsonb_to_recordset(p_rows) as x(
    name text,
    phone text,
    email text,
    zone text,
    neighborhood text,
    age smallint,
    team text,
    status text,
    participation text,
    consent boolean,
    consent_at timestamptz,
    consent_purpose text
  );
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.nexo_cloud_import_people(uuid, jsonb) from public, anon;
grant execute on function public.nexo_cloud_import_people(uuid, jsonb) to authenticated;

-- 4. Restauración de copias preservando neighborhood, age y participation
create or replace function public.nexo_backup_restore(backup_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare data jsonb;
begin
  perform nexo_private.require_admin();
  lock table public.nexo_teams, public.nexo_zones, public.nexo_people, public.nexo_tasks in exclusive mode;
  select payload into strict data from nexo_private.backups where id = backup_id;
  perform nexo_private.snapshot();
  insert into public.nexo_teams(name, description)
    select name, coalesce(description, '')
    from jsonb_to_recordset(coalesce(data->'teams', '[]'::jsonb)) as t(name text, description text)
    on conflict(name) do nothing;
  insert into public.nexo_zones(name, municipality, lat, lon, radius)
    select name, coalesce(municipality, ''), lat, lon, coalesce(radius, 2000)
    from jsonb_to_recordset(coalesce(data->'zones', '[]'::jsonb)) as z(name text, municipality text, lat double precision, lon double precision, radius integer)
    on conflict(name) do nothing;
  insert into public.nexo_teams(name)
    select distinct r->>'team'
    from (select value r from jsonb_array_elements(data->'people') union all select value from jsonb_array_elements(data->'tasks')) rows
    where nullif(r->>'team', '') is not null
    on conflict(name) do nothing;
  insert into public.nexo_zones(name)
    select distinct r->>'zone'
    from (select value r from jsonb_array_elements(data->'people') union all select value from jsonb_array_elements(data->'tasks')) rows
    where nullif(r->>'zone', '') is not null
    on conflict(name) do nothing;
  delete from public.nexo_people where id is not null;
  delete from public.nexo_tasks where id is not null;
  insert into public.nexo_people(
    id, name, phone, email, zone, neighborhood, age, team, status, participation, consent, created, consent_at, consent_purpose, consent_revoked_at
  )
  select
    id, name, phone, coalesce(email, ''), zone, coalesce(neighborhood, ''), age, team, status,
    coalesce(nullif(participation, ''), 'Por confirmar'),
    consent, created,
    coalesce(consent_at, now()),
    coalesce(consent_purpose, 'Gestión administrativa de contactos y coordinación operativa'),
    consent_revoked_at
  from jsonb_populate_recordset(null::public.nexo_people, data->'people');
  insert into public.nexo_tasks(
    id, name, category, team, due, status, priority, assignee_id, notes, zone
  )
  select
    id, name, coalesce(category, ''), team, due, status, coalesce(priority, 'Media'),
    case when exists (
      select 1 from public.nexo_members m
      where m.user_id = t.assignee_id and m.active
        and (m.role = 'admin' or exists (select 1 from public.nexo_team_members tm where tm.user_id = m.user_id and tm.team = t.team))
    ) then assignee_id else null end,
    coalesce(notes, ''),
    zone
  from jsonb_populate_recordset(null::public.nexo_tasks, data->'tasks') t;
end $$;
revoke all on function public.nexo_backup_restore(uuid) from public, anon;
grant execute on function public.nexo_backup_restore(uuid) to authenticated;

create or replace function public.nexo_cloud_backup_restore(p_space uuid, p_backup uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare data jsonb;
begin
  if nexo_private.cloud_role(p_space) is distinct from 'admin' then
    raise exception 'Acceso denegado';
  end if;
  lock table public.nexo_cloud_teams, public.nexo_cloud_zones, public.nexo_cloud_people, public.nexo_cloud_tasks in exclusive mode;
  select payload into strict data from nexo_private.cloud_backups where id = p_backup and space_id = p_space;
  perform nexo_private.cloud_snapshot(p_space);
  insert into public.nexo_cloud_teams(space_id, name, description)
    select p_space, name, coalesce(description, '')
    from jsonb_to_recordset(coalesce(data->'teams', '[]'::jsonb)) as t(name text, description text)
    on conflict(space_id, name) do nothing;
  insert into public.nexo_cloud_zones(space_id, name, municipality, lat, lon, radius)
    select p_space, name, coalesce(municipality, ''), lat, lon, coalesce(radius, 2000)
    from jsonb_to_recordset(coalesce(data->'zones', '[]'::jsonb)) as z(name text, municipality text, lat double precision, lon double precision, radius integer)
    on conflict(space_id, name) do nothing;
  delete from public.nexo_cloud_people where space_id = p_space;
  delete from public.nexo_cloud_tasks where space_id = p_space;
  insert into public.nexo_cloud_people(
    id, space_id, name, phone, email, zone, neighborhood, age, team, status, participation, consent, created, consent_at, consent_purpose, consent_revoked_at
  )
  select
    id, p_space, name, phone, coalesce(email, ''), zone, coalesce(neighborhood, ''), age, team, status,
    coalesce(nullif(participation, ''), 'Por confirmar'),
    consent, created,
    coalesce(consent_at, now()),
    coalesce(consent_purpose, 'Gestión administrativa de contactos y coordinación operativa'),
    consent_revoked_at
  from jsonb_populate_recordset(null::public.nexo_cloud_people, data->'people');
  insert into public.nexo_cloud_tasks(
    id, space_id, name, category, team, due, status, priority, assignee_id, notes, zone
  )
  select
    t.id, p_space, t.name, coalesce(t.category, ''), t.team, t.due, t.status, coalesce(t.priority, 'Media'),
    case when exists (
      select 1 from public.nexo_cloud_members m
      where m.space_id = p_space and m.user_id = t.assignee_id
        and (
          m.role = 'admin'
          or exists (
            select 1 from public.nexo_cloud_member_teams mt
            join public.nexo_cloud_teams ct on ct.space_id = mt.space_id and ct.id = mt.team_id
            where mt.space_id = p_space and mt.user_id = m.user_id and ct.name = t.team
          )
        )
    ) then t.assignee_id else null end,
    coalesce(t.notes, ''),
    t.zone
  from jsonb_populate_recordset(null::public.nexo_cloud_tasks, data->'tasks') t;
end $$;
revoke all on function public.nexo_cloud_backup_restore(uuid, uuid) from public, anon;
grant execute on function public.nexo_cloud_backup_restore(uuid, uuid) to authenticated;

-- 5. Latido anti-pausa con escritura real en PostgreSQL (máximo 1 escritura cada 6 horas)
create table if not exists public.nexo_keepalive (
  id smallint primary key check (id = 1),
  status text not null default 'ok',
  created_at timestamptz not null default now(),
  last_ping_at timestamptz not null default now(),
  ping_count bigint not null default 0
);

alter table public.nexo_keepalive
  add column if not exists last_ping_at timestamptz not null default now(),
  add column if not exists ping_count bigint not null default 0;

insert into public.nexo_keepalive (id, status)
values (1, 'ok')
on conflict (id) do nothing;

alter table public.nexo_keepalive enable row level security;

revoke all on public.nexo_keepalive from public, anon, authenticated;
grant select on public.nexo_keepalive to anon, authenticated;

drop policy if exists "nexo_keepalive_read" on public.nexo_keepalive;
create policy "nexo_keepalive_read"
  on public.nexo_keepalive
  for select
  to anon, authenticated
  using (true);

create or replace function public.nexo_keepalive_ping() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  row_out record;
begin
  update public.nexo_keepalive
  set
    last_ping_at = now(),
    ping_count = ping_count + 1
  where id = 1
    and (ping_count = 0 or last_ping_at < now() - interval '6 hours');

  select status, last_ping_at, ping_count
    into row_out
  from public.nexo_keepalive
  where id = 1;

  return jsonb_build_object(
    'status', coalesce(row_out.status, 'ok'),
    'last_ping_at', row_out.last_ping_at,
    'ping_count', coalesce(row_out.ping_count, 0)
  );
end $$;

revoke all on function public.nexo_keepalive_ping() from public;
grant execute on function public.nexo_keepalive_ping() to anon, authenticated;
