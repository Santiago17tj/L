-- Keep privileged implementations outside the exposed public API schema.
alter function public.nexo_directory() set schema nexo_private;
create function public.nexo_directory() returns table(user_id uuid,display_name text,role text,active boolean,email text,teams text[]) language sql security invoker set search_path='' as $$ select * from nexo_private.nexo_directory() $$;
alter function public.nexo_member_save(uuid,text,text,boolean,text[]) set schema nexo_private;
create function public.nexo_member_save(p_user uuid,p_name text,p_role text,p_active boolean,p_teams text[]) returns void language sql security invoker set search_path='' as $$ select nexo_private.nexo_member_save(p_user,p_name,p_role,p_active,p_teams) $$;
revoke all on function public.nexo_directory(),public.nexo_member_save(uuid,text,text,boolean,text[]),nexo_private.nexo_directory(),nexo_private.nexo_member_save(uuid,text,text,boolean,text[]) from public,anon;
grant execute on function public.nexo_directory(),public.nexo_member_save(uuid,text,text,boolean,text[]),nexo_private.nexo_directory(),nexo_private.nexo_member_save(uuid,text,text,boolean,text[]) to authenticated;
