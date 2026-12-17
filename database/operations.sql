-- Nexo only: szrbdmqrrkzqrqpnnyuq. Additive operational upgrade.
create table public.nexo_teams(id uuid primary key default gen_random_uuid(),name text not null unique check(length(trim(name)) between 3 and 80),description text not null default '' check(length(description)<=500),created_at timestamptz not null default now());
insert into public.nexo_teams(name) values ('Coordinación'),('Logística'),('Comunicaciones'),('Voluntariado');
create table public.nexo_zones(name text primary key check(length(trim(name)) between 2 and 80),municipality text not null default '' check(length(municipality)<=100),lat double precision,lon double precision,radius integer not null default 2000 check(radius between 100 and 100000),check((lat is null and lon is null) or (lat is not null and lon is not null and lat between -4.3 and 13.6 and lon between -82 and -66)));
insert into public.nexo_zones(name) values('Centro'),('Norte'),('Sur'),('Oriente'),('Occidente');
alter table public.nexo_people drop constraint nexo_people_team_check;
alter table public.nexo_people drop constraint nexo_people_zone_check;
alter table public.nexo_tasks drop constraint nexo_tasks_team_check;
alter table public.nexo_people add constraint people_team_fk foreign key(team) references public.nexo_teams(name) on update cascade;
alter table public.nexo_tasks add constraint tasks_team_fk foreign key(team) references public.nexo_teams(name) on update cascade;
alter table public.nexo_people add constraint people_zone_fk foreign key(zone) references public.nexo_zones(name) on update cascade;
alter table public.nexo_members drop constraint nexo_members_role_check;
alter table public.nexo_members add constraint member_role_check check(role in ('admin','coordinator','operator','reader','editor'));
alter table public.nexo_members add column display_name text not null default 'Miembro' check(length(trim(display_name)) between 2 and 100);
update public.nexo_members set display_name='Administrador' where role='admin';
create table public.nexo_team_members(user_id uuid not null references public.nexo_members(user_id) on delete cascade,team text not null references public.nexo_teams(name) on update cascade on delete cascade,primary key(user_id,team));
insert into public.nexo_team_members select m.user_id,t.name from public.nexo_members m cross join public.nexo_teams t where role<>'admin';
create index nexo_team_members_team_idx on public.nexo_team_members(team,user_id);
alter table public.nexo_tasks add column priority text not null default 'Media' check(priority in ('Baja','Media','Alta','Urgente'));
alter table public.nexo_tasks add column assignee_id uuid references public.nexo_members(user_id);
create index nexo_tasks_assignee_idx on public.nexo_tasks(assignee_id);
alter table public.nexo_people add column consent_at timestamptz not null default now();
alter table public.nexo_people add column consent_purpose text not null default 'Gestión administrativa de contactos y coordinación operativa' check(length(trim(consent_purpose)) between 5 and 500);
create unique index nexo_people_team_email_unique on public.nexo_people(team,lower(trim(email)));
create index nexo_people_team_idx on public.nexo_people(team);
create index nexo_tasks_team_idx on public.nexo_tasks(team);
create function nexo_private.active_role() returns text language sql stable security definer set search_path='' as $$select role from public.nexo_members where user_id=(select auth.uid()) and active$$;
create function nexo_private.team_access(p_team text,p_write boolean default false,p_delete boolean default false) returns boolean language sql stable security definer set search_path='' as $$select coalesce(nexo_private.active_role()='admin' or (exists(select 1 from public.nexo_team_members where user_id=(select auth.uid()) and team=p_team) and case when p_delete then nexo_private.active_role()='coordinator' when p_write then nexo_private.active_role() in ('coordinator','operator','editor') else nexo_private.active_role() is not null end),false)$$;
revoke all on function nexo_private.active_role(),nexo_private.team_access(text,boolean,boolean) from public,anon;
grant usage on schema nexo_private to authenticated;
grant execute on function nexo_private.active_role(),nexo_private.team_access(text,boolean,boolean) to authenticated;
-- These helper functions reveal only the caller's permissions; private tables stay inaccessible.
drop policy people_read on public.nexo_people;drop policy people_write on public.nexo_people;
drop policy tasks_read on public.nexo_tasks;drop policy tasks_write on public.nexo_tasks;
create policy people_read on public.nexo_people for select to authenticated using(nexo_private.team_access(team));
create policy people_insert on public.nexo_people for insert to authenticated with check(nexo_private.team_access(team,true));
create policy people_update on public.nexo_people for update to authenticated using(nexo_private.team_access(team,true)) with check(nexo_private.team_access(team,true));
create policy people_delete on public.nexo_people for delete to authenticated using(nexo_private.team_access(team,true,true));
create policy tasks_read on public.nexo_tasks for select to authenticated using(nexo_private.team_access(team));
create policy tasks_insert on public.nexo_tasks for insert to authenticated with check(nexo_private.team_access(team,true));
create policy tasks_update on public.nexo_tasks for update to authenticated using(nexo_private.team_access(team,true)) with check(nexo_private.team_access(team,true));
create policy tasks_delete on public.nexo_tasks for delete to authenticated using(nexo_private.team_access(team,true,true));
alter table public.nexo_teams enable row level security;alter table public.nexo_zones enable row level security;alter table public.nexo_team_members enable row level security;
revoke all on public.nexo_teams,public.nexo_zones,public.nexo_team_members from anon,authenticated;
grant select,insert,update,delete on public.nexo_teams,public.nexo_zones to authenticated;
grant select on public.nexo_team_members to authenticated;
create policy teams_read on public.nexo_teams for select to authenticated using(nexo_private.team_access(name));
create policy teams_admin on public.nexo_teams for all to authenticated using((select nexo_private.active_role())='admin') with check((select nexo_private.active_role())='admin');
create policy zones_read on public.nexo_zones for select to authenticated using((select nexo_private.active_role()) is not null);
create policy zones_admin on public.nexo_zones for all to authenticated using((select nexo_private.active_role())='admin') with check((select nexo_private.active_role())='admin');
create policy team_members_read on public.nexo_team_members for select to authenticated using(user_id=(select auth.uid()) or (select nexo_private.active_role())='admin');
create policy members_admin_read on public.nexo_members for select to authenticated using((select nexo_private.active_role())='admin');
create function public.nexo_directory() returns table(user_id uuid,display_name text,role text,active boolean,email text,teams text[]) language sql security definer set search_path='' as $$
select m.user_id,m.display_name,m.role,m.active,case when nexo_private.active_role()='admin' then u.email else null end,
array(select tm.team from public.nexo_team_members tm where tm.user_id=m.user_id and nexo_private.team_access(tm.team) order by tm.team)
from public.nexo_members m join auth.users u on u.id=m.user_id where nexo_private.active_role()='admin' or (nexo_private.active_role() is not null and m.active and (m.role='admin' or m.user_id=auth.uid() or exists(select 1 from public.nexo_team_members tm where tm.user_id=m.user_id and nexo_private.team_access(tm.team)))) $$;
create function public.nexo_member_save(p_user uuid,p_name text,p_role text,p_active boolean,p_teams text[]) returns void language plpgsql security definer set search_path='' as $$
begin perform nexo_private.require_admin();lock table public.nexo_members in share row exclusive mode;
 if p_user=auth.uid() and (p_role<>'admin' or not p_active) then raise exception 'No puedes quitar tu propio acceso administrador';end if;
 if p_role not in ('admin','coordinator','operator','reader') then raise exception 'Rol inválido';end if;
 if exists(select 1 from unnest(p_teams) t where not exists(select 1 from public.nexo_teams where name=t)) then raise exception 'Equipo inválido';end if;
 update public.nexo_members set display_name=trim(p_name),role=p_role,active=p_active where user_id=p_user;
 if not found then raise exception 'Usuario inexistente';end if;
 delete from public.nexo_team_members where user_id=p_user;
 insert into public.nexo_team_members select p_user,t from (select distinct unnest(p_teams) t) s;
 update public.nexo_tasks set assignee_id=null where assignee_id=p_user and (not p_active or (p_role<>'admin' and not(team=any(p_teams))));
end $$;
revoke all on function public.nexo_directory(),public.nexo_member_save(uuid,text,text,boolean,text[]) from public,anon;
grant execute on function public.nexo_directory(),public.nexo_member_save(uuid,text,text,boolean,text[]) to authenticated;
create function nexo_private.task_guard() returns trigger language plpgsql security definer set search_path='' as $$begin
 if new.assignee_id is not null and not exists(select 1 from public.nexo_members m where m.user_id=new.assignee_id and m.active and (m.role='admin' or exists(select 1 from public.nexo_team_members tm where tm.user_id=m.user_id and tm.team=new.team))) then raise exception 'El responsable no pertenece al equipo o está inactivo';end if;
 return new;end$$;
create constraint trigger task_guard after insert or update on public.nexo_tasks deferrable initially deferred for each row execute function nexo_private.task_guard();
create function nexo_private.person_guard() returns trigger language plpgsql set search_path='' as $$begin new.updated_at=clock_timestamp();return new;end$$;
create trigger person_guard before insert or update on public.nexo_people for each row execute function nexo_private.person_guard();
create trigger task_stamp before insert or update on public.nexo_tasks for each row execute function nexo_private.person_guard();
create table public.nexo_audit_events(id bigint generated always as identity primary key,occurred_at timestamptz not null default now(),actor_id uuid,actor_name text not null,entity text not null,record_id text not null,action text not null,team text,changed_fields text[] not null default '{}');
alter table public.nexo_audit_events enable row level security;
revoke all on public.nexo_audit_events from public,anon,authenticated;
grant select on public.nexo_audit_events to authenticated;
create index nexo_audit_team_time_idx on public.nexo_audit_events(team,occurred_at desc);
create policy audit_read on public.nexo_audit_events for select to authenticated using((select nexo_private.active_role())='admin' or (nexo_private.team_access(team) and (select nexo_private.active_role())='coordinator'));
create function nexo_private.audit_change() returns trigger language plpgsql security definer set search_path='' as $$
declare oldj jsonb;newj jsonb;rowj jsonb;fields text[];scope text;
begin oldj=case when tg_op='INSERT' then '{}'::jsonb else to_jsonb(old) end;newj=case when tg_op='DELETE' then '{}'::jsonb else to_jsonb(new) end;rowj=case when tg_op='DELETE' then oldj else newj end;
 select coalesce(array_agg(key order by key),'{}') into fields from jsonb_object_keys(oldj||newj) key where oldj->key is distinct from newj->key and key<>'updated_at';
 scope=case when tg_table_name in ('nexo_people','nexo_tasks') then rowj->>'team' else null end;
 -- Moving a record is administrative history: do not leak the destination to its former team.
 if tg_op='UPDATE' and oldj->>'team' is distinct from newj->>'team' then scope=null;end if;
 insert into public.nexo_audit_events(actor_id,actor_name,entity,record_id,action,team,changed_fields) values(auth.uid(),coalesce((select display_name from public.nexo_members where user_id=auth.uid()),'Sistema'),tg_table_name,coalesce(rowj->>'id',rowj->>'user_id',rowj->>'name',''),tg_op,scope,fields);
 return coalesce(new,old);end $$;
create trigger people_audit after insert or update or delete on public.nexo_people for each row execute function nexo_private.audit_change();
create trigger tasks_audit after insert or update or delete on public.nexo_tasks for each row execute function nexo_private.audit_change();
create trigger teams_audit after insert or update or delete on public.nexo_teams for each row execute function nexo_private.audit_change();
create trigger zones_audit after insert or update or delete on public.nexo_zones for each row execute function nexo_private.audit_change();
create trigger members_audit after insert or update or delete on public.nexo_members for each row execute function nexo_private.audit_change();
create trigger team_members_audit after insert or update or delete on public.nexo_team_members for each row execute function nexo_private.audit_change();
create table public.nexo_consent_records(id bigint generated always as identity primary key,person_id uuid not null references public.nexo_people(id) on delete cascade,recorded_at timestamptz not null default now(),consent_at timestamptz not null,purpose text not null,actor_id uuid);
alter table public.nexo_consent_records enable row level security;
revoke all on public.nexo_consent_records from public,anon,authenticated;grant select on public.nexo_consent_records to authenticated;
create index nexo_consent_person_idx on public.nexo_consent_records(person_id);
create policy consent_read on public.nexo_consent_records for select to authenticated using(exists(select 1 from public.nexo_people p where p.id=person_id));
create function nexo_private.consent_record() returns trigger language plpgsql security definer set search_path='' as $$begin
 if tg_op='INSERT' or new.consent_at is distinct from old.consent_at or new.consent_purpose is distinct from old.consent_purpose then insert into public.nexo_consent_records(person_id,consent_at,purpose,actor_id) values(new.id,new.consent_at,new.consent_purpose,auth.uid());end if;return new;end$$;
create trigger consent_record after insert or update on public.nexo_people for each row execute function nexo_private.consent_record();
create function public.nexo_import_people(p_rows jsonb) returns integer language plpgsql security invoker set search_path='' as $$declare n integer;begin
 if jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows) not between 1 and 500 then raise exception 'El lote debe tener entre 1 y 500 registros';end if;
 insert into public.nexo_people(name,phone,email,zone,team,status,consent,consent_at,consent_purpose)
 select trim(x.name),trim(x.phone),lower(trim(x.email)),x.zone,x.team,x.status,x.consent,x.consent_at,x.consent_purpose from jsonb_to_recordset(p_rows) as x(name text,phone text,email text,zone text,team text,status text,consent boolean,consent_at timestamptz,consent_purpose text);
 get diagnostics n=row_count;return n;end$$;
revoke all on function public.nexo_import_people(jsonb) from public,anon;grant execute on function public.nexo_import_people(jsonb) to authenticated;
revoke all on function nexo_private.task_guard(),nexo_private.person_guard(),nexo_private.audit_change(),nexo_private.consent_record() from public,anon,authenticated;
-- Preserve the original rows and backups. Historical v1 snapshots are restored using defaults for new fields.
create or replace function public.nexo_backup_restore(backup_id uuid) returns void language plpgsql security definer set search_path='' as $$declare data jsonb;begin
 perform nexo_private.require_admin();lock table public.nexo_people,public.nexo_tasks in exclusive mode;
 select payload into strict data from nexo_private.backups where id=backup_id;perform nexo_private.snapshot();
 if exists(select 1 from jsonb_array_elements(data->'people') p where not exists(select 1 from public.nexo_teams where name=p->>'team') or not exists(select 1 from public.nexo_zones where name=p->>'zone')) then raise exception 'Restaura primero los equipos y zonas requeridos por la copia';end if;
 delete from public.nexo_people where id is not null;delete from public.nexo_tasks where id is not null;
 insert into public.nexo_people(id,name,phone,email,zone,team,status,consent,created,consent_at,consent_purpose) select id,name,phone,email,zone,team,status,consent,created,coalesce(consent_at,now()),coalesce(consent_purpose,'Gestión administrativa de contactos y coordinación operativa') from jsonb_populate_recordset(null::public.nexo_people,data->'people');
 insert into public.nexo_tasks(id,name,category,team,due,status,priority,assignee_id) select id,name,category,team,due,status,coalesce(priority,'Media'),case when exists(select 1 from public.nexo_members m where m.user_id=t.assignee_id and m.active and (m.role='admin' or exists(select 1 from public.nexo_team_members tm where tm.user_id=m.user_id and tm.team=t.team))) then assignee_id else null end from jsonb_populate_recordset(null::public.nexo_tasks,data->'tasks') t;
end$$;

-- Snapshots include reference metadata; accounts and access grants are never restored automatically.
create or replace function nexo_private.snapshot() returns uuid language plpgsql security definer set search_path='' as $$declare result uuid;begin
 lock table public.nexo_teams,public.nexo_zones,public.nexo_people,public.nexo_tasks in share mode;
 insert into nexo_private.backups(payload) select jsonb_build_object('version',2,'teams',coalesce((select jsonb_agg(t) from public.nexo_teams t),'[]'::jsonb),'zones',coalesce((select jsonb_agg(z) from public.nexo_zones z),'[]'::jsonb),'people',coalesce((select jsonb_agg(p) from public.nexo_people p),'[]'::jsonb),'tasks',coalesce((select jsonb_agg(t) from public.nexo_tasks t),'[]'::jsonb)) returning id into result;
 delete from nexo_private.backups where created_at<now()-interval '30 days';return result;end$$;
create or replace function public.nexo_backup_restore(backup_id uuid) returns void language plpgsql security definer set search_path='' as $$declare data jsonb;begin
 perform nexo_private.require_admin();lock table public.nexo_teams,public.nexo_zones,public.nexo_people,public.nexo_tasks in exclusive mode;
 select payload into strict data from nexo_private.backups where id=backup_id;perform nexo_private.snapshot();
 insert into public.nexo_teams(name,description) select name,coalesce(description,'') from jsonb_to_recordset(coalesce(data->'teams','[]'::jsonb)) as t(name text,description text) on conflict(name) do nothing;
 insert into public.nexo_zones(name,municipality,lat,lon,radius) select name,coalesce(municipality,''),lat,lon,coalesce(radius,2000) from jsonb_to_recordset(coalesce(data->'zones','[]'::jsonb)) as z(name text,municipality text,lat double precision,lon double precision,radius integer) on conflict(name) do nothing;
 -- Compatibility with v1 copies. Missing team/zone names are recovered without granting anyone new access.
 insert into public.nexo_teams(name) select distinct r->>'team' from (select value r from jsonb_array_elements(data->'people') union all select value from jsonb_array_elements(data->'tasks')) rows on conflict(name) do nothing;
 insert into public.nexo_zones(name) select distinct r->>'zone' from jsonb_array_elements(data->'people') r on conflict(name) do nothing;
 delete from public.nexo_people where id is not null;delete from public.nexo_tasks where id is not null;
 insert into public.nexo_people(id,name,phone,email,zone,team,status,consent,created,consent_at,consent_purpose) select id,name,phone,email,zone,team,status,consent,created,coalesce(consent_at,now()),coalesce(consent_purpose,'Gestión administrativa de contactos y coordinación operativa') from jsonb_populate_recordset(null::public.nexo_people,data->'people');
 insert into public.nexo_tasks(id,name,category,team,due,status,priority,assignee_id) select id,name,category,team,due,status,coalesce(priority,'Media'),case when exists(select 1 from public.nexo_members m where m.user_id=t.assignee_id and m.active and (m.role='admin' or exists(select 1 from public.nexo_team_members tm where tm.user_id=m.user_id and tm.team=t.team))) then assignee_id else null end from jsonb_populate_recordset(null::public.nexo_tasks,data->'tasks') t;
end$$;
