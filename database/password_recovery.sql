-- Recovery addresses belong to an Auth user and are never exposed by the Data API.
create table nexo_private.recovery_addresses (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  verified_at timestamptz not null default now()
);
create table nexo_private.recovery_verifications (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  token_hash bytea not null unique,
  expires_at timestamptz not null
);
create table nexo_private.recovery_limits (
  key_hash bytea not null,
  window_start timestamptz not null,
  attempts integer not null,
  primary key(key_hash,window_start)
);
alter table nexo_private.recovery_addresses enable row level security;
alter table nexo_private.recovery_verifications enable row level security;
alter table nexo_private.recovery_limits enable row level security;
revoke all on nexo_private.recovery_addresses,nexo_private.recovery_verifications,nexo_private.recovery_limits from public,anon,authenticated;

create function public.nexo_recovery_slot(p_key text,p_seconds int,p_max int) returns boolean
language plpgsql security definer set search_path='' as $$
declare used int;
begin
  insert into nexo_private.recovery_limits as limits
  values(sha256(convert_to(p_key,'UTF8')),date_bin(make_interval(secs=>p_seconds),now(),'2000-01-01'::timestamptz),1)
  on conflict(key_hash,window_start) do update set attempts=limits.attempts+1 where limits.attempts<p_max
  returning attempts into used;
  delete from nexo_private.recovery_limits where window_start<now()-interval '2 days';
  return used is not null;
end $$;

create function public.nexo_recovery_status(p_user uuid) returns text
language sql stable security definer set search_path='' as $$
  select email from nexo_private.recovery_addresses where user_id=p_user;
$$;

create function public.nexo_recovery_prepare(p_user uuid,p_email text) returns text
language plpgsql security definer set search_path='' as $$
declare token text := encode(extensions.gen_random_bytes(32),'hex');
begin
  insert into nexo_private.recovery_verifications(user_id,email,token_hash,expires_at)
  values(p_user,p_email,sha256(convert_to(token,'UTF8')),now()+interval '30 minutes')
  on conflict(user_id) do update set email=excluded.email,token_hash=excluded.token_hash,expires_at=excluded.expires_at;
  return token;
end $$;

create function public.nexo_recovery_verify(p_user uuid,p_token text) returns boolean
language plpgsql security definer set search_path='' as $$
declare target text;
begin
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' then return false; end if;
  delete from nexo_private.recovery_verifications
  where user_id=p_user and token_hash=sha256(convert_to(p_token,'UTF8')) and expires_at>now()
  returning email into target;
  if target is null then return false; end if;
  insert into nexo_private.recovery_addresses(user_id,email) values(p_user,target)
  on conflict(user_id) do update set email=excluded.email,verified_at=now();
  return true;
end $$;

create function public.nexo_recovery_account(p_login text,p_email text) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',u.id,'email',u.email) from auth.users u
  join nexo_private.recovery_addresses r on r.user_id=u.id
  where u.email=p_login and r.email=p_email and u.deleted_at is null;
$$;

revoke execute on function public.nexo_recovery_slot(text,int,int),public.nexo_recovery_status(uuid),
  public.nexo_recovery_prepare(uuid,text),public.nexo_recovery_verify(uuid,text),public.nexo_recovery_account(text,text)
  from public,anon,authenticated;
grant execute on function public.nexo_recovery_slot(text,int,int),public.nexo_recovery_status(uuid),
  public.nexo_recovery_prepare(uuid,text),public.nexo_recovery_verify(uuid,text),public.nexo_recovery_account(text,text)
  to service_role;
