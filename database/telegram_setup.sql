alter table nexo_private.channels add column manual_at timestamptz,add column manual_status text;
create function nexo_private.telegram_state() returns jsonb language plpgsql security definer set search_path='' as $$declare r jsonb;begin perform nexo_private.require_admin();select jsonb_build_object('configured',true,'destination',destination,'send_time',send_time,'enabled',enabled,'next_run',next_run,'last_status',last_status,'manual_at',manual_at,'manual_status',manual_status,'bot_username',options->>'bot_username') into r from nexo_private.channels where channel='telegram';return coalesce(r,'{"configured":false}'::jsonb);end$$;
create function public.nexo_telegram_state() returns jsonb language sql security invoker set search_path='' as $$select nexo_private.telegram_state()$$;
create function nexo_private.telegram_save(p_token text,p_destination text,p_time time,p_enabled boolean,p_username text) returns void language plpgsql security definer set search_path='' as $$begin
 perform nexo_private.require_admin();
 if p_enabled and (nullif(trim(p_token),'') is not null or not exists(select 1 from nexo_private.channels where channel='telegram' and destination=p_destination and manual_status='Aceptado por el proveedor')) then raise exception 'Guarda el destino y prueba el bot antes de activar el envío diario';end if;
 perform public.nexo_channel_save('telegram',p_token,p_destination,jsonb_build_object('bot_username',p_username),p_time,p_enabled);
 if not p_enabled then update nexo_private.channels set manual_at=null,manual_status=null where channel='telegram';end if;
end$$;
create function public.nexo_telegram_save(p_token text,p_destination text,p_time time,p_enabled boolean,p_username text) returns void language sql security invoker set search_path='' as $$select nexo_private.telegram_save(p_token,p_destination,p_time,p_enabled,p_username)$$;
revoke all on function nexo_private.telegram_state(),public.nexo_telegram_state(),nexo_private.telegram_save(text,text,time,boolean,text),public.nexo_telegram_save(text,text,time,boolean,text) from public,anon;
grant execute on function nexo_private.telegram_state(),public.nexo_telegram_state(),nexo_private.telegram_save(text,text,time,boolean,text),public.nexo_telegram_save(text,text,time,boolean,text) to authenticated;
create function public.nexo_telegram_service(p_test boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$declare c nexo_private.channels;secret text;begin
 select * into c from nexo_private.channels where channel='telegram' for update;
 if not found then raise exception 'Primero guarda la conexión de Telegram';end if;
 if p_test then
 if c.manual_at>now()-interval '30 seconds' then raise exception 'Espera 30 segundos antes de otra prueba';end if;
 update nexo_private.channels set manual_at=clock_timestamp(),manual_status='En proceso; revisa el chat antes de repetir' where channel='telegram' returning * into c;
 end if;
 select decrypted_secret into strict secret from vault.decrypted_secrets where id=c.secret_id;
 return jsonb_build_object('token',secret,'destination',c.destination,'attempt',c.manual_at,'summary',jsonb_build_object('people',(select count(*) from public.nexo_people),'active',(select count(*) from public.nexo_people where status='Activo'),'tasks',(select count(*) from public.nexo_tasks),'done',(select count(*) from public.nexo_tasks where status='Completada'),'overdue',(select count(*) from public.nexo_tasks where status<>'Completada' and due<(now() at time zone 'America/Bogota')::date)));
end$$;
create function public.nexo_telegram_result(p_attempt timestamptz,p_status text) returns void language sql security definer set search_path='' as $$update nexo_private.channels set manual_status=left(p_status,180) where channel='telegram' and manual_at=p_attempt$$;
revoke all on function public.nexo_telegram_service(boolean),public.nexo_telegram_result(timestamptz,text) from public,anon,authenticated;
grant execute on function public.nexo_telegram_service(boolean),public.nexo_telegram_result(timestamptz,text) to service_role;
