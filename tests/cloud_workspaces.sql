begin;
create function pg_temp.check_true(ok boolean,label text) returns void language plpgsql as $$
begin if ok is not true then raise exception 'Failed: %',label; end if; end $$;
create function pg_temp.check_denied(statement text) returns void language plpgsql as $$
begin execute statement; raise exception 'Expected authorization failure';
exception when insufficient_privilege then null;
end $$;

insert into auth.users(id,email) values
 ('10000000-0000-4000-8000-000000000001','fixture-one@accounts.invalid'),
 ('10000000-0000-4000-8000-000000000002','fixture-two@accounts.invalid'),
 ('10000000-0000-4000-8000-000000000003','fixture-three@accounts.invalid');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select set_config('test.owner_space',public.nexo_cloud_create('Espacio A','Titular A')::text,true);
select pg_temp.check_true(
 public.nexo_cloud_create('Espacio repetido','Titular A')=current_setting('test.owner_space')::uuid,
 'creating twice returns the same owned workspace');
insert into public.nexo_cloud_teams(space_id,name) values(current_setting('test.owner_space')::uuid,'Privado');
insert into public.nexo_cloud_tasks(space_id,name,category,team,due,status) values
 (current_setting('test.owner_space')::uuid,'Visible A','Administración','General',current_date,'Pendiente'),
 (current_setting('test.owner_space')::uuid,'Oculto A','Administración','Privado',current_date,'Pendiente');
select set_config('test.invite',public.nexo_cloud_invite_create(
 current_setting('test.owner_space')::uuid,
 (select id from public.nexo_cloud_teams where space_id=current_setting('test.owner_space')::uuid and name='General'),
 'reader'),true);

select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select set_config('test.other_space',public.nexo_cloud_create('Espacio B','Titular B')::text,true);
insert into public.nexo_cloud_tasks(space_id,name,category,team,due,status)
 values(current_setting('test.other_space')::uuid,'Privado B','Administración','General',current_date,'Pendiente');
select pg_temp.check_true((select count(*) from public.nexo_cloud_spaces)=1,'owner sees only own workspace');
select pg_temp.check_true((select count(*) from public.nexo_cloud_tasks)=1,'owner sees only own tasks');
select pg_temp.check_true((select count(*) from public.nexo_tasks)=0,'new account has no access to original organization');
select pg_temp.check_true((select count(*) from public.nexo_cloud_directory(current_setting('test.owner_space')::uuid))=0,'directory isolated');
select pg_temp.check_denied($test$insert into public.nexo_cloud_tasks(space_id,name,category,team,due,status)
 values(current_setting('test.owner_space')::uuid,'Denied','Administración','General',current_date,'Pendiente')$test$);
select pg_temp.check_true(public.nexo_cloud_invite_preview(current_setting('test.invite'))->>'team'='General','invite preview shows scope');
select pg_temp.check_true(public.nexo_cloud_invite_accept(current_setting('test.invite'),'Invitado B')=current_setting('test.owner_space')::uuid,'accept invite');
select pg_temp.check_true((select count(*) from public.nexo_cloud_tasks where space_id=current_setting('test.owner_space')::uuid)=1,'reader only sees assigned team');
select pg_temp.check_true(not exists(select 1 from public.nexo_cloud_tasks where name='Oculto A'),'reader cannot see another team');
select pg_temp.check_denied($test$insert into public.nexo_cloud_tasks(space_id,name,category,team,due,status)
 values(current_setting('test.owner_space')::uuid,'Denied','Administración','General',current_date,'Pendiente')$test$);

select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select pg_temp.check_true(public.nexo_cloud_invite_preview(current_setting('test.invite')) is null,'used invitation is unavailable to third user');
do $$begin
  perform public.nexo_cloud_invite_accept(current_setting('test.invite'),'Tercera persona');
  raise exception 'Expected used invite rejection';
exception when raise_exception then
  if sqlerrm <> 'La invitación ya fue utilizada.' then raise; end if;
end $$;

select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.nexo_cloud_member_remove(current_setting('test.owner_space')::uuid,'10000000-0000-4000-8000-000000000002');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select pg_temp.check_true((select count(*) from public.nexo_cloud_tasks)=1,'removed access immediately hides shared records');
set constraints all immediate;
rollback;
select 'Cloud isolation, idempotent creation, one-use invite, team scope and revocation passed' as result;
