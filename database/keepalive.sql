-- Tabla mínima de solo lectura para mantener activo el proyecto gratuito de Supabase
-- sin exponer datos personales ni operativos.
create table if not exists public.nexo_keepalive (
  id smallint primary key check (id = 1),
  status text not null default 'ok',
  created_at timestamptz not null default now()
);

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
