create table nexo_private.channels(
 channel text primary key check(channel in ('telegram','whatsapp')),secret_id uuid not null,
 destination text not null, options jsonb not null default '{}',send_time time not null default '08:00',
 enabled boolean not null default false,next_run timestamptz,last_attempt timestamptz,last_status text
);
alter table nexo_private.channels enable row level security;
create function public.nexo_channel_save(p_channel text,p_token text,p_destination text,p_options jsonb,p_time time,p_enabled boolean) returns void language plpgsql security definer set search_path='' as $$
declare sid uuid; next_time timestamptz;
begin
 perform nexo_private.require_admin();
 if p_channel not in ('telegram','whatsapp') or p_destination is null or char_length(p_destination)>100 then raise exception 'Canal o destino inválido';end if;
 if p_channel='telegram' and p_destination !~ '^(-?[0-9]+|@[a-zA-Z0-9_]{5,})$' then raise exception 'Chat ID inválido';end if;
 if p_channel='whatsapp' and (p_destination !~ '^[1-9][0-9]{6,14}$' or coalesce(p_options->>'phone_id','') !~ '^[0-9]+$' or coalesce(p_options->>'template','') !~ '^[a-z0-9_]+$' or coalesce(p_options->>'language','') !~ '^[a-z]{2}(_[A-Z]{2})?$') then raise exception 'Revisa número, ID, plantilla e idioma';end if;
 select secret_id into sid from nexo_private.channels where channel=p_channel for update;
 if nullif(trim(p_token),'') is not null then
 if length(p_token)>4096 then raise exception 'Token inválido';end if;
 if sid is null then select vault.create_secret(p_token) into sid;else perform vault.update_secret(sid,p_token);end if;
 end if;
 if sid is null then raise exception 'Introduce el token del canal';end if;
 next_time:=((now() at time zone 'America/Bogota')::date+p_time) at time zone 'America/Bogota';
 if next_time<=now() then next_time:=next_time+interval '1 day';end if;
 insert into nexo_private.channels(channel,secret_id,destination,options,send_time,enabled,next_run) values(p_channel,sid,p_destination,p_options,p_time,p_enabled,next_time)
 on conflict(channel) do update set secret_id=excluded.secret_id,destination=excluded.destination,options=excluded.options,send_time=excluded.send_time,enabled=excluded.enabled,next_run=excluded.next_run;
end $$;
create function public.nexo_channel_list() returns table(channel text,destination text,options jsonb,send_time time,enabled boolean,next_run timestamptz,last_attempt timestamptz,last_status text) language plpgsql security definer set search_path='' as $$
begin perform nexo_private.require_admin();return query select c.channel,c.destination,c.options,c.send_time,c.enabled,c.next_run,c.last_attempt,c.last_status from nexo_private.channels c order by c.channel;end $$;
create function public.nexo_channel_pause(p_channel text) returns void language plpgsql security definer set search_path='' as $$ begin perform nexo_private.require_admin();update nexo_private.channels set enabled=false where channel=p_channel;end $$;
revoke all on function public.nexo_channel_save(text,text,text,jsonb,time,boolean),public.nexo_channel_list(),public.nexo_channel_pause(text) from public,anon;
grant execute on function public.nexo_channel_save(text,text,text,jsonb,time,boolean),public.nexo_channel_list(),public.nexo_channel_pause(text) to authenticated;
create function public.nexo_dispatch_claim() returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 with due as (select channel from nexo_private.channels where enabled and next_run<=now() order by next_run for update skip locked limit 2),claimed as (
 update nexo_private.channels c set next_run=(((now() at time zone 'America/Bogota')::date+1)+c.send_time) at time zone 'America/Bogota',last_attempt=now(),last_status='En proceso; si se interrumpe, revisar antes de reenviar'
 from due where c.channel=due.channel returning c.*)
 select coalesce(jsonb_agg(jsonb_build_object('channel',c.channel,'destination',c.destination,'options',c.options,'token',s.decrypted_secret,'attempt',c.last_attempt)),'[]'::jsonb) into result from claimed c join vault.decrypted_secrets s on s.id=c.secret_id;
 return jsonb_build_object('jobs',result,'summary',jsonb_build_object('people',(select count(*) from public.nexo_people),'active',(select count(*) from public.nexo_people where status='Activo'),'tasks',(select count(*) from public.nexo_tasks),'done',(select count(*) from public.nexo_tasks where status='Completada'),'overdue',(select count(*) from public.nexo_tasks where status<>'Completada' and due<(now() at time zone 'America/Bogota')::date)));
end $$;
create function public.nexo_dispatch_result(p_channel text,p_attempt timestamptz,p_status text) returns void language sql security definer set search_path='' as $$ update nexo_private.channels set last_status=left(p_status,180) where channel=p_channel and last_attempt=p_attempt $$;
revoke all on function public.nexo_dispatch_claim(),public.nexo_dispatch_result(text,timestamptz,text) from public,anon,authenticated;
grant execute on function public.nexo_dispatch_claim(),public.nexo_dispatch_result(text,timestamptz,text) to service_role;
create extension if not exists pg_net;
select vault.create_secret('__SCHEDULER_SECRET__','nexo_dispatch_secret');
select cron.schedule('nexo-message-dispatch','* * * * *',$cron$select net.http_post(url:='https://szrbdmqrrkzqrqpnnyuq.supabase.co/functions/v1/nexo-dispatch',headers:=jsonb_build_object('Content-Type','application/json','x-dispatch-secret',(select decrypted_secret from vault.decrypted_secrets where name='nexo_dispatch_secret')),body:='{}'::jsonb);$cron$);
