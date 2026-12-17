-- Functional and data-model upgrades for Nexo Gestión.
-- Run after schema.sql .. cloud_workspaces.sql.

-- 1. Missing RPC used by nexo-dispatch Edge Function
create or replace function public.nexo_dispatch_authorized(p_secret text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    p_secret <> '' and p_secret = (
      select decrypted_secret from vault.decrypted_secrets where name = 'nexo_dispatch_secret' limit 1
    ),
    false
  );
$$;
revoke all on function public.nexo_dispatch_authorized(text) from public, anon, authenticated;
grant execute on function public.nexo_dispatch_authorized(text) to service_role;

-- 2. Optional email on nexo_people & nexo_cloud_people + partial unique indexes
do $$
declare
  c record;
begin
  for c in
    select conrelid::regclass as tbl, conname
    from pg_constraint
    where conrelid in ('public.nexo_people'::regclass, 'public.nexo_cloud_people'::regclass)
      and contype = 'c'
      and (
        pg_get_constraintdef(oid) ~* 'position\(''@'''
        or pg_get_constraintdef(oid) ~* '^\s*CHECK\s*\(\(?consent\)?\)\s*$'
        or conname in ('people_email_format', 'nexo_people_email_check', 'nexo_cloud_people_email_check', 'nexo_people_consent_check', 'nexo_cloud_people_consent_check')
      )
  loop
    execute format('alter table %s drop constraint if exists %I', c.tbl, c.conname);
  end loop;
end $$;

alter table public.nexo_people
  alter column email set default '',
  add column if not exists consent_revoked_at timestamptz,
  add constraint people_email_format check (
    char_length(email) <= 254
    and (trim(email) = '' or email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
  ),
  add constraint people_consent_state check (
    (consent = true and consent_revoked_at is null)
    or (consent = false and status = 'Inactivo' and consent_revoked_at is not null)
  );

drop index if exists public.nexo_people_team_email_unique;
create unique index if not exists nexo_people_team_email_unique
  on public.nexo_people(team, lower(trim(email)))
  where trim(email) <> '';
create unique index if not exists nexo_people_team_phone_no_email_unique
  on public.nexo_people(team, regexp_replace(phone, '[^0-9]', '', 'g'))
  where trim(email) = '';

alter table public.nexo_cloud_people
  alter column email set default '',
  add column if not exists consent_revoked_at timestamptz,
  add constraint cloud_people_email_format check (
    char_length(email) <= 254
    and (trim(email) = '' or email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
  ),
  add constraint cloud_people_consent_state check (
    (consent = true and consent_revoked_at is null)
    or (consent = false and status = 'Inactivo' and consent_revoked_at is not null)
  );

drop index if exists public.nexo_cloud_people_unique_email;
create unique index if not exists nexo_cloud_people_unique_email
  on public.nexo_cloud_people(space_id, team, lower(trim(email)))
  where trim(email) <> '';
create unique index if not exists nexo_cloud_people_unique_phone_no_email
  on public.nexo_cloud_people(space_id, team, regexp_replace(phone, '[^0-9]', '', 'g'))
  where trim(email) = '';

grant update(consent_revoked_at) on public.nexo_cloud_people to authenticated;

create or replace function public.nexo_import_people(p_rows jsonb) returns integer
language plpgsql security invoker set search_path = '' as $$
declare n integer;
begin
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) not between 1 and 500 then
    raise exception 'El lote debe tener entre 1 y 500 registros';
  end if;
  insert into public.nexo_people(name, phone, email, zone, team, status, consent, consent_at, consent_purpose)
  select
    trim(x.name),
    trim(x.phone),
    coalesce(lower(trim(x.email)), ''),
    x.zone,
    x.team,
    x.status,
    x.consent,
    x.consent_at,
    x.consent_purpose
  from jsonb_to_recordset(p_rows) as x(
    name text,
    phone text,
    email text,
    zone text,
    team text,
    status text,
    consent boolean,
    consent_at timestamptz,
    consent_purpose text
  );
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.nexo_import_people(jsonb) from public, anon;
grant execute on function public.nexo_import_people(jsonb) to authenticated;

-- 3. Notes and operational zone on nexo_tasks & nexo_cloud_tasks
alter table public.nexo_tasks
  add column if not exists notes text not null default '' check (char_length(notes) <= 1000),
  add column if not exists zone text references public.nexo_zones(name) on update cascade on delete set null;
create index if not exists nexo_tasks_zone_idx on public.nexo_tasks(zone);

alter table public.nexo_cloud_tasks
  add column if not exists notes text not null default '' check (char_length(notes) <= 1000),
  add column if not exists zone text;
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.nexo_cloud_tasks'::regclass and conname = 'cloud_tasks_zone_fk'
  ) then
    alter table public.nexo_cloud_tasks
      add constraint cloud_tasks_zone_fk
      foreign key (space_id, zone) references public.nexo_cloud_zones(space_id, name)
      on update cascade on delete set null (zone);
  end if;
end $$;
create index if not exists nexo_cloud_tasks_zone_idx on public.nexo_cloud_tasks(space_id, zone);
grant update(notes, zone) on public.nexo_cloud_tasks to authenticated;

-- 4. Consent revocation tracking + cloud consent records
create or replace function nexo_private.consent_record() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and not new.consent then
    raise exception 'Debe existir consentimiento para registrar una persona.';
  end if;
  if tg_op = 'INSERT' then
    insert into public.nexo_consent_records(person_id, consent_at, purpose, actor_id)
    values (new.id, new.consent_at, new.consent_purpose, auth.uid());
  elsif old.consent and not new.consent then
    insert into public.nexo_consent_records(person_id, consent_at, purpose, actor_id)
    values (
      new.id,
      coalesce(new.consent_revoked_at, now()),
      'REVOCACIÓN DE CONSENTIMIENTO · ' || new.consent_purpose,
      auth.uid()
    );
  elsif new.consent and (
    not old.consent
    or new.consent_at is distinct from old.consent_at
    or new.consent_purpose is distinct from old.consent_purpose
  ) then
    insert into public.nexo_consent_records(person_id, consent_at, purpose, actor_id)
    values (new.id, new.consent_at, new.consent_purpose, auth.uid());
  end if;
  return new;
end $$;
revoke all on function nexo_private.consent_record() from public, anon, authenticated;

create table if not exists public.nexo_cloud_consent_records (
  id bigint generated always as identity primary key,
  space_id uuid not null references public.nexo_cloud_spaces(id) on delete cascade,
  person_id uuid not null references public.nexo_cloud_people(id) on delete cascade,
  recorded_at timestamptz not null default now(),
  consent_at timestamptz not null,
  purpose text not null,
  actor_id uuid
);
alter table public.nexo_cloud_consent_records enable row level security;
revoke all on public.nexo_cloud_consent_records from public, anon, authenticated;
grant select on public.nexo_cloud_consent_records to authenticated;
create index if not exists nexo_cloud_consent_person_idx
  on public.nexo_cloud_consent_records(space_id, person_id);
drop policy if exists cloud_consent_read on public.nexo_cloud_consent_records;
create policy cloud_consent_read on public.nexo_cloud_consent_records for select to authenticated
  using (exists (
    select 1 from public.nexo_cloud_people p where p.id = person_id and p.space_id = space_id
  ));

create or replace function nexo_private.cloud_consent_record() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and not new.consent then
    raise exception 'Debe existir consentimiento para registrar una persona.';
  end if;
  if tg_op = 'INSERT' then
    insert into public.nexo_cloud_consent_records(space_id, person_id, consent_at, purpose, actor_id)
    values (new.space_id, new.id, new.consent_at, new.consent_purpose, auth.uid());
  elsif old.consent and not new.consent then
    insert into public.nexo_cloud_consent_records(space_id, person_id, consent_at, purpose, actor_id)
    values (
      new.space_id,
      new.id,
      coalesce(new.consent_revoked_at, now()),
      'REVOCACIÓN DE CONSENTIMIENTO · ' || new.consent_purpose,
      auth.uid()
    );
  elsif new.consent and (
    not old.consent
    or new.consent_at is distinct from old.consent_at
    or new.consent_purpose is distinct from old.consent_purpose
  ) then
    insert into public.nexo_cloud_consent_records(space_id, person_id, consent_at, purpose, actor_id)
    values (new.space_id, new.id, new.consent_at, new.consent_purpose, auth.uid());
  end if;
  return new;
end $$;
revoke all on function nexo_private.cloud_consent_record() from public, anon, authenticated;

drop trigger if exists cloud_consent_record on public.nexo_cloud_people;
create trigger cloud_consent_record
  after insert or update on public.nexo_cloud_people
  for each row execute function nexo_private.cloud_consent_record();

-- 5. Cloud workspaces parity: zone cascade, multi-team members, member editor, atomic import, backups
do $$
declare fk record;
begin
  for fk in
    select conname
    from pg_constraint
    where conrelid = 'public.nexo_cloud_people'::regclass
      and contype = 'f'
      and confrelid = 'public.nexo_cloud_zones'::regclass
  loop
    execute format('alter table public.nexo_cloud_people drop constraint if exists %I', fk.conname);
  end loop;
end $$;

alter table public.nexo_cloud_people
  add constraint cloud_people_zone_fk
  foreign key (space_id, zone) references public.nexo_cloud_zones(space_id, name) on update cascade;

create table if not exists public.nexo_cloud_member_teams (
  space_id uuid not null,
  user_id uuid not null,
  team_id uuid not null,
  primary key (space_id, user_id, team_id),
  foreign key (space_id, user_id) references public.nexo_cloud_members(space_id, user_id) on delete cascade,
  foreign key (space_id, team_id) references public.nexo_cloud_teams(space_id, id) on delete cascade
);
alter table public.nexo_cloud_member_teams enable row level security;
revoke all on public.nexo_cloud_member_teams from public, anon, authenticated;
grant select on public.nexo_cloud_member_teams to authenticated;
drop policy if exists cloud_member_teams_read on public.nexo_cloud_member_teams;
create policy cloud_member_teams_read on public.nexo_cloud_member_teams for select to authenticated
  using (user_id = (select auth.uid()) or nexo_private.cloud_role(space_id) = 'admin');

insert into public.nexo_cloud_member_teams(space_id, user_id, team_id)
  select space_id, user_id, team_id
  from public.nexo_cloud_members
  where team_id is not null
on conflict do nothing;

create or replace function nexo_private.cloud_team_role(p_space uuid, p_team text) returns text
language sql stable security definer set search_path = '' as $$
  select m.role from public.nexo_cloud_members m
  where m.space_id = p_space and m.user_id = (select auth.uid())
    and (
      m.role = 'admin'
      or exists (
        select 1 from public.nexo_cloud_member_teams mt
        join public.nexo_cloud_teams t on t.space_id = mt.space_id and t.id = mt.team_id
        where mt.space_id = m.space_id and mt.user_id = m.user_id and t.name = p_team
      )
      or exists (
        select 1 from public.nexo_cloud_teams t
        where t.space_id = m.space_id and t.id = m.team_id and t.name = p_team
      )
    );
$$;

create or replace function nexo_private.cloud_assignment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.assignee_id is not null and not exists (
    select 1 from public.nexo_cloud_members m
    where m.space_id = new.space_id and m.user_id = new.assignee_id
      and (
        m.role = 'admin'
        or exists (
          select 1 from public.nexo_cloud_member_teams mt
          join public.nexo_cloud_teams t on t.space_id = mt.space_id and t.id = mt.team_id
          where mt.space_id = m.space_id and mt.user_id = m.user_id and t.name = new.team
        )
        or exists (
          select 1 from public.nexo_cloud_teams t
          where t.space_id = m.space_id and t.id = m.team_id and t.name = new.team
        )
      )
  ) then
    raise exception 'El responsable debe pertenecer al equipo.';
  end if;
  return new;
end $$;

create or replace function nexo_private.cloud_directory(p_space uuid)
returns table(user_id uuid, display_name text, role text, active boolean, teams text[])
language sql stable security definer set search_path = '' as $$
  select
    m.user_id,
    m.display_name,
    m.role,
    true,
    array(
      select distinct t.name
      from public.nexo_cloud_teams t
      left join public.nexo_cloud_member_teams mt
        on mt.space_id = t.space_id and mt.team_id = t.id and mt.user_id = m.user_id
      where t.space_id = m.space_id
        and (mt.team_id is not null or t.id = m.team_id)
        and (nexo_private.cloud_role(p_space) = 'admin' or nexo_private.cloud_team_role(p_space, t.name) is not null)
      order by t.name
    )
  from public.nexo_cloud_members m
  where m.space_id = p_space
    and nexo_private.cloud_role(p_space) is not null
    and (
      m.role = 'admin'
      or nexo_private.cloud_role(p_space) = 'admin'
      or m.user_id = (select auth.uid())
      or exists (
        select 1 from public.nexo_cloud_teams t
        left join public.nexo_cloud_member_teams mt
          on mt.space_id = t.space_id and mt.team_id = t.id and mt.user_id = m.user_id
        where t.space_id = m.space_id
          and (mt.team_id is not null or t.id = m.team_id)
          and nexo_private.cloud_team_role(p_space, t.name) is not null
      )
    )
  order by m.display_name, m.user_id;
$$;

create or replace function nexo_private.cloud_invite_accept(p_token text, p_display text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare invite nexo_private.cloud_invites; recipient uuid := auth.uid();
begin
  if recipient is null or p_token is null or p_token !~ '^[a-f0-9]{64}$' then
    raise exception 'Invitación inválida.';
  end if;
  select * into invite from nexo_private.cloud_invites
    where token_hash = sha256(convert_to(p_token, 'UTF8')) for update;
  if not found or invite.revoked or invite.expires_at <= now() then
    raise exception 'La invitación venció o fue revocada.';
  end if;
  if invite.accepted_by = recipient and exists (
    select 1 from public.nexo_cloud_members where space_id = invite.space_id and user_id = recipient
  ) then
    return invite.space_id;
  end if;
  if invite.accepted_by is not null then
    raise exception 'La invitación ya fue utilizada.';
  end if;
  if exists (
    select 1 from public.nexo_cloud_members where space_id = invite.space_id and user_id = recipient
  ) then
    return invite.space_id;
  end if;
  insert into public.nexo_cloud_members(space_id, user_id, display_name, role, team_id)
  values (invite.space_id, recipient, trim(p_display), invite.role, invite.team_id)
  on conflict(space_id, user_id) do nothing;
  if found then
    insert into public.nexo_cloud_member_teams(space_id, user_id, team_id)
    values (invite.space_id, recipient, invite.team_id)
    on conflict do nothing;
    update nexo_private.cloud_invites set accepted_by = recipient where id = invite.id;
  end if;
  return invite.space_id;
end $$;

create or replace function nexo_private.cloud_member_save(
  p_space uuid,
  p_user uuid,
  p_role text,
  p_teams uuid[]
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  team_ids uuid[] := coalesce(p_teams, array[]::uuid[]);
  primary_team uuid := null;
begin
  if nexo_private.cloud_role(p_space) is distinct from 'admin' then
    raise exception 'Solo el titular puede editar miembros.';
  end if;
  if p_user = (select auth.uid()) then
    raise exception 'No puedes cambiar tu propio rol de titular.';
  end if;
  if p_role not in ('coordinator', 'operator', 'reader') then
    raise exception 'Rol inválido.';
  end if;
  if exists (
    select 1 from unnest(team_ids) tid
    where not exists (select 1 from public.nexo_cloud_teams t where t.space_id = p_space and t.id = tid)
  ) then
    raise exception 'Equipo inválido para este espacio.';
  end if;
  if not exists (
    select 1 from public.nexo_cloud_members m where m.space_id = p_space and m.user_id = p_user and m.role <> 'admin'
  ) then
    raise exception 'Miembro no editable.';
  end if;
  if array_length(team_ids, 1) > 0 then
    primary_team := team_ids[1];
  end if;
  update public.nexo_cloud_members
    set role = p_role, team_id = primary_team
    where space_id = p_space and user_id = p_user;
  delete from public.nexo_cloud_member_teams where space_id = p_space and user_id = p_user;
  insert into public.nexo_cloud_member_teams(space_id, user_id, team_id)
    select p_space, p_user, tid from (select distinct unnest(team_ids) tid) s;
  update public.nexo_cloud_tasks t
    set assignee_id = null
    where t.space_id = p_space and t.assignee_id = p_user
      and not exists (
        select 1 from public.nexo_cloud_teams ct
        where ct.space_id = p_space and ct.name = t.team and ct.id = any(team_ids)
      );
end $$;

create or replace function public.nexo_cloud_member_save(
  p_space uuid,
  p_user uuid,
  p_role text,
  p_teams uuid[]
) returns void
language sql security invoker set search_path = '' as $$
  select nexo_private.cloud_member_save(p_space, p_user, p_role, p_teams);
$$;

create or replace function public.nexo_cloud_import_people(p_space uuid, p_rows jsonb) returns integer
language plpgsql security invoker set search_path = '' as $$
declare n integer;
begin
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) not between 1 and 500 then
    raise exception 'El lote debe tener entre 1 y 500 registros';
  end if;
  insert into public.nexo_cloud_people(
    space_id, name, phone, email, zone, team, status, consent, consent_at, consent_purpose
  )
  select
    p_space,
    trim(x.name),
    trim(x.phone),
    coalesce(lower(trim(x.email)), ''),
    x.zone,
    x.team,
    x.status,
    x.consent,
    x.consent_at,
    x.consent_purpose
  from jsonb_to_recordset(p_rows) as x(
    name text,
    phone text,
    email text,
    zone text,
    team text,
    status text,
    consent boolean,
    consent_at timestamptz,
    consent_purpose text
  );
  get diagnostics n = row_count;
  return n;
end $$;

-- Cloud backups (same-DB snapshots scoped to space_id)
create table if not exists nexo_private.cloud_backups (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.nexo_cloud_spaces(id) on delete cascade,
  created_at timestamptz not null default now(),
  payload jsonb not null
);
alter table nexo_private.cloud_backups enable row level security;
create index if not exists cloud_backups_space_idx
  on nexo_private.cloud_backups(space_id, created_at desc);

create or replace function nexo_private.cloud_snapshot(p_space uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare result uuid;
begin
  if nexo_private.cloud_role(p_space) is distinct from 'admin' then
    raise exception 'Solo el titular puede crear copias.';
  end if;
  lock table public.nexo_cloud_teams, public.nexo_cloud_zones, public.nexo_cloud_people, public.nexo_cloud_tasks in share mode;
  insert into nexo_private.cloud_backups(space_id, payload)
  select p_space, jsonb_build_object(
    'version', 3,
    'teams', coalesce((select jsonb_agg(t) from public.nexo_cloud_teams t where t.space_id = p_space), '[]'::jsonb),
    'zones', coalesce((select jsonb_agg(z) from public.nexo_cloud_zones z where z.space_id = p_space), '[]'::jsonb),
    'people', coalesce((select jsonb_agg(p) from public.nexo_cloud_people p where p.space_id = p_space), '[]'::jsonb),
    'tasks', coalesce((select jsonb_agg(t) from public.nexo_cloud_tasks t where t.space_id = p_space), '[]'::jsonb)
  )
  returning id into result;
  delete from nexo_private.cloud_backups where space_id = p_space and created_at < now() - interval '30 days';
  return result;
end $$;

create or replace function public.nexo_cloud_backup_create(p_space uuid) returns uuid
language sql security invoker set search_path = '' as $$
  select nexo_private.cloud_snapshot(p_space);
$$;

create or replace function public.nexo_cloud_backup_list(p_space uuid)
returns table(id uuid, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  if nexo_private.cloud_role(p_space) is distinct from 'admin' then
    raise exception 'Acceso denegado';
  end if;
  return query
    select b.id, b.created_at
    from nexo_private.cloud_backups b
    where b.space_id = p_space
    order by b.created_at desc
    limit 100;
end $$;

create or replace function public.nexo_cloud_backup_download(p_space uuid, p_backup uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if nexo_private.cloud_role(p_space) is distinct from 'admin' then
    raise exception 'Acceso denegado';
  end if;
  select payload into strict result
  from nexo_private.cloud_backups
  where id = p_backup and space_id = p_space;
  return result;
end $$;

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
    id, space_id, name, phone, email, zone, team, status, consent, created, consent_at, consent_purpose, consent_revoked_at
  )
  select
    id, p_space, name, phone, coalesce(email, ''), zone, team, status, consent, created,
    coalesce(consent_at, now()),
    coalesce(consent_purpose, 'Gestión administrativa de contactos y coordinación operativa'),
    consent_revoked_at
  from jsonb_populate_recordset(null::public.nexo_cloud_people, data->'people');
  insert into public.nexo_cloud_tasks(
    id, space_id, name, category, team, due, status, priority, assignee_id, notes, zone
  )
  select
    t.id, p_space, t.name, t.category, t.team, t.due, t.status, coalesce(t.priority, 'Media'),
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

-- Update legacy snapshot & restore to preserve notes, zone, and consent_revoked_at
create or replace function nexo_private.snapshot() returns uuid
language plpgsql security definer set search_path = '' as $$
declare result uuid;
begin
  lock table public.nexo_teams, public.nexo_zones, public.nexo_people, public.nexo_tasks in share mode;
  insert into nexo_private.backups(payload)
  select jsonb_build_object(
    'version', 3,
    'teams', coalesce((select jsonb_agg(t) from public.nexo_teams t), '[]'::jsonb),
    'zones', coalesce((select jsonb_agg(z) from public.nexo_zones z), '[]'::jsonb),
    'people', coalesce((select jsonb_agg(p) from public.nexo_people p), '[]'::jsonb),
    'tasks', coalesce((select jsonb_agg(t) from public.nexo_tasks t), '[]'::jsonb)
  )
  returning id into result;
  delete from nexo_private.backups where created_at < now() - interval '30 days';
  return result;
end $$;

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
    id, name, phone, email, zone, team, status, consent, created, consent_at, consent_purpose, consent_revoked_at
  )
  select
    id, name, phone, coalesce(email, ''), zone, team, status, consent, created,
    coalesce(consent_at, now()),
    coalesce(consent_purpose, 'Gestión administrativa de contactos y coordinación operativa'),
    consent_revoked_at
  from jsonb_populate_recordset(null::public.nexo_people, data->'people');
  insert into public.nexo_tasks(
    id, name, category, team, due, status, priority, assignee_id, notes, zone
  )
  select
    id, name, category, team, due, status, coalesce(priority, 'Media'),
    case when exists (
      select 1 from public.nexo_members m
      where m.user_id = t.assignee_id and m.active
        and (m.role = 'admin' or exists (select 1 from public.nexo_team_members tm where tm.user_id = m.user_id and tm.team = t.team))
    ) then assignee_id else null end,
    coalesce(notes, ''),
    zone
  from jsonb_populate_recordset(null::public.nexo_tasks, data->'tasks') t;
end $$;

-- Lock down execution permissions on all cloud/new functions
do $$
declare fn record;
begin
  for fn in
    select p.oid::regprocedure as signature
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'public' and p.proname like 'nexo_cloud_%' and p.proname <> 'nexo_cloud_signup_slot')
       or (n.nspname = 'nexo_private' and p.proname like 'cloud_%' and p.proname not in ('cloud_audit', 'cloud_assignment', 'cloud_consent_record'))
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', fn.signature);
    execute format('grant execute on function %s to authenticated', fn.signature);
  end loop;
end $$;
