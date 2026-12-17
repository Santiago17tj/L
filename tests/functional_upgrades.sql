begin;
create function pg_temp.assert(ok boolean, label text) returns void language plpgsql as $$
begin if ok is not true then raise exception 'FAILED: %', label; end if; end $$;

create function pg_temp.denied(q text) returns void language plpgsql as $$
begin
  execute q;
  raise exception 'EXPECTED_DENIAL';
exception when others then
  if sqlerrm = 'EXPECTED_DENIAL' then raise; end if;
end $$;

-- 1. Legacy organization upgrades: phone-only person, duplicate phone without email, revocation, task notes/zone
select set_config('request.jwt.claim.sub', (select user_id::text from public.nexo_members where role = 'admin' and active limit 1), true);
set local role authenticated;

insert into public.nexo_teams(name) values ('Equipo Upgrade');
insert into public.nexo_zones(name) values ('Zona Upgrade');

-- Person without email succeeds
select public.nexo_import_people('[{"name":"Sin Correo","phone":"3101234567","email":"","zone":"Zona Upgrade","team":"Equipo Upgrade","status":"Activo","consent":true,"consent_at":"2026-11-01T12:00:00Z","consent_purpose":"Contacto territorial"}]');
select pg_temp.assert(exists(select 1 from public.nexo_people where name = 'Sin Correo' and email = ''), 'person without email allowed');

-- Duplicate phone without email in same team is rejected
select pg_temp.denied($q$
  insert into public.nexo_people(name, phone, email, zone, team, status, consent)
  values('Duplicado Tel', '310 123 4567', '', 'Zona Upgrade', 'Equipo Upgrade', 'Activo', true)
$q$);

-- Revoking consent records revocation entry in nexo_consent_records
update public.nexo_people
  set consent = false, status = 'Inactivo', consent_revoked_at = now()
  where name = 'Sin Correo' and team = 'Equipo Upgrade';
select pg_temp.assert(exists(
  select 1 from public.nexo_consent_records c
  join public.nexo_people p on p.id = c.person_id
  where p.name = 'Sin Correo' and c.purpose like 'REVOCACIÓN DE CONSENTIMIENTO%'
), 'consent revocation audited');

-- Task with notes and zone
insert into public.nexo_tasks(name, category, team, due, status, priority, notes, zone)
  values('Tarea Zona', 'Logística', 'Equipo Upgrade', current_date, 'Pendiente', 'Alta', 'Llevar planillas', 'Zona Upgrade');
select pg_temp.assert(exists(select 1 from public.nexo_tasks where name = 'Tarea Zona' and notes = 'Llevar planillas' and zone = 'Zona Upgrade'), 'task notes and zone stored');

reset role;

-- 2. Cloud workspaces parity: multi-team member save, cloud import, cloud backup/restore
insert into auth.users(id, email) values
  ('30000000-0000-4000-8000-000000000001', 'cloud-owner-upg@accounts.invalid'),
  ('30000000-0000-4000-8000-000000000002', 'cloud-member-upg@accounts.invalid');

set local role authenticated;
select set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000001', true);
select set_config('test.space', public.nexo_cloud_create('Espacio Upgrade', 'Titular Upgrade')::text, true);
insert into public.nexo_cloud_teams(space_id, name) values (current_setting('test.space')::uuid, 'Logística Nube');
select set_config('test.team_general', (select id::text from public.nexo_cloud_teams where space_id = current_setting('test.space')::uuid and name = 'General'), true);
select set_config('test.team_logistica', (select id::text from public.nexo_cloud_teams where space_id = current_setting('test.space')::uuid and name = 'Logística Nube'), true);
select set_config('test.invite', public.nexo_cloud_invite_create(current_setting('test.space')::uuid, current_setting('test.team_general')::uuid, 'reader'), true);

select set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000002', true);
select public.nexo_cloud_invite_accept(current_setting('test.invite'), 'Miembro Nube');

-- Owner updates member to coordinator across 2 teams
select set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000001', true);
select public.nexo_cloud_member_save(
  current_setting('test.space')::uuid,
  '30000000-0000-4000-8000-000000000002',
  'coordinator',
  array[current_setting('test.team_general')::uuid, current_setting('test.team_logistica')::uuid]
);

select set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000002', true);
select public.nexo_cloud_import_people(
  current_setting('test.space')::uuid,
  '[{"name":"Nube Sin Email","phone":"3200000001","email":"","zone":"General","team":"Logística Nube","status":"Activo","consent":true,"consent_at":"2026-11-01T12:00:00Z","consent_purpose":"Contacto nube"}]'
);
select pg_temp.assert(exists(select 1 from public.nexo_cloud_people where space_id = current_setting('test.space')::uuid and name = 'Nube Sin Email'), 'cloud multi-team member imported phone-only contact');

-- Cloud backup and restore
select set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000001', true);
select set_config('test.cloud_backup', public.nexo_cloud_backup_create(current_setting('test.space')::uuid)::text, true);
delete from public.nexo_cloud_people where space_id = current_setting('test.space')::uuid;
select public.nexo_cloud_backup_restore(current_setting('test.space')::uuid, current_setting('test.cloud_backup')::uuid);
select pg_temp.assert(exists(select 1 from public.nexo_cloud_people where space_id = current_setting('test.space')::uuid and name = 'Nube Sin Email'), 'cloud backup restore recovered records');

reset role;
rollback;
select 'Functional upgrades SQL checks passed and rolled back cleanly' as result;
