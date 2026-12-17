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
