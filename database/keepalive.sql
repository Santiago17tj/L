-- Tabla mínima y latido controlado para mantener activo el proyecto gratuito de Supabase
-- sin exponer datos personales ni operativos.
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

-- RPC segura que registra actividad real de escritura en PostgreSQL
-- limitada a máximo 1 escritura cada 6 horas para evitar abuso.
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
