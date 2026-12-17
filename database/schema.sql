-- Apply only to the new dedicated Nexo Gestion project.
-- Never apply to JP Racing Base (snzqauzmtydcheryfwmd).
create table public.nexo_members (
  user_id uuid primary key references auth.users(id),
  role text not null check (role in ('admin','editor','reader')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.nexo_members enable row level security;
revoke all on public.nexo_members from anon, authenticated;
grant select on public.nexo_members to authenticated;
create policy own_membership on public.nexo_members for select to authenticated
using (user_id = (select auth.uid()));

create table public.nexo_people (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 3 and 100),
  phone text not null check (char_length(trim(phone)) between 7 and 35),
  email text not null check (char_length(email) <= 254 and position('@' in email) > 1),
  zone text not null check (zone in ('Centro','Norte','Sur','Oriente','Occidente')),
  team text not null check (team in ('Coordinación','Logística','Comunicaciones','Voluntariado')),
  status text not null check (status in ('Activo','Pendiente','Inactivo')),
  consent boolean not null check (consent),
  created date not null default (now() at time zone 'America/Bogota')::date,
  updated_at timestamptz not null default now()
);
create table public.nexo_tasks (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 3 and 120),
  category text not null check (category in ('Administración','Planeación','Reunión','Logística','Comunidad','Otra')),
  team text not null check (team in ('Coordinación','Logística','Comunicaciones','Voluntariado')),
  due date not null,
  status text not null check (status in ('Pendiente','En progreso','Completada')),
  updated_at timestamptz not null default now()
);
alter table public.nexo_people enable row level security;
alter table public.nexo_tasks enable row level security;
revoke all on public.nexo_people, public.nexo_tasks from anon, authenticated;
grant select, insert, update, delete on public.nexo_people, public.nexo_tasks to authenticated;

create policy people_read on public.nexo_people for select to authenticated
using (exists (select 1 from public.nexo_members m where m.user_id=(select auth.uid()) and m.active));
create policy people_write on public.nexo_people for all to authenticated
using (exists (select 1 from public.nexo_members m where m.user_id=(select auth.uid()) and m.active and m.role in ('admin','editor')))
with check (exists (select 1 from public.nexo_members m where m.user_id=(select auth.uid()) and m.active and m.role in ('admin','editor')));
create policy tasks_read on public.nexo_tasks for select to authenticated
using (exists (select 1 from public.nexo_members m where m.user_id=(select auth.uid()) and m.active));
create policy tasks_write on public.nexo_tasks for all to authenticated
using (exists (select 1 from public.nexo_members m where m.user_id=(select auth.uid()) and m.active and m.role in ('admin','editor')))
with check (exists (select 1 from public.nexo_members m where m.user_id=(select auth.uid()) and m.active and m.role in ('admin','editor')));
create index nexo_people_created_idx on public.nexo_people(created desc);
create index nexo_tasks_due_idx on public.nexo_tasks(due);
-- Membership creation is server-side only. No automatic first-user administrator.
