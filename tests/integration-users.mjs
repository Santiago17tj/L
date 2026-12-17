import fs from 'node:fs';import assert from 'node:assert/strict';import {createClient} from '@supabase/supabase-js';
const url='https://szrbdmqrrkzqrqpnnyuq.supabase.co',key='sb_publishable_51zpIHxxbD3JHrP50J97Qw_Maq5L8jp';
const options={auth:{persistSession:false}};const db=createClient(url,key,options),other=createClient(url,key,options);
const password=fs.readFileSync('.nexo-access.txt','utf8').match(/Contraseña inicial: (\S+)/)[1];
assert.equal((await db.auth.signInWithPassword({email:'adminnexo@example.invalid',password})).error,null);
const email=`nexo-test-${Date.now()}@example.invalid`;const create=await db.functions.invoke('nexo-users',{body:{name:'Usuario de prueba operativa',email,role:'operator',teams:['Logística']}});assert.equal(create.error,null);assert.ok(create.data.user_id);fs.writeFileSync('.nexo-test-user.json',JSON.stringify({id:create.data.user_id,email}));
let recordId;
try{
 assert.equal((await other.auth.signInWithPassword({email,password:create.data.temporary_password})).error,null);
 const teams=await other.from('nexo_teams').select('name');assert.deepEqual(teams.data.map(t=>t.name),['Logística']);
 const contact={name:'Prueba aislamiento real',phone:'3000000000',email,zone:'Centro',team:'Coordinación',status:'Activo',consent:true};
 assert.ok((await other.from('nexo_people').insert(contact)).error);
 const inserted=await other.from('nexo_people').insert({...contact,team:'Logística'}).select().single();assert.equal(inserted.error,null);recordId=inserted.data.id;
 const changed=await other.from('nexo_people').update({status:'Inactivo'}).eq('id',recordId).eq('updated_at',inserted.data.updated_at).select().single();assert.equal(changed.error,null);
 const stale=await other.from('nexo_people').update({status:'Pendiente'}).eq('id',recordId).eq('updated_at',inserted.data.updated_at).select().single();assert.ok(stale.error);
 assert.ok((await other.rpc('nexo_member_save',{p_user:create.data.user_id,p_name:'Escalada',p_role:'admin',p_active:true,p_teams:[]})).error);
 assert.ok((await other.functions.invoke('nexo-users',{body:{name:'No autorizado',email:'blocked@example.invalid',role:'admin',teams:[]}})).error);
 assert.equal((await db.rpc('nexo_member_save',{p_user:create.data.user_id,p_name:'Usuario de prueba operativa',p_role:'operator',p_active:false,p_teams:['Logística']})).error,null);
 assert.equal((await other.from('nexo_people').select('*')).data.length,0);
 console.log('Verificado: creación de cuenta, login, equipo aislado, bloqueo de escalada, edición concurrente y desactivación inmediata.');
}finally{
 if(recordId)await db.from('nexo_people').delete().eq('id',recordId);
 await db.rpc('nexo_member_save',{p_user:create.data.user_id,p_name:'Usuario de prueba operativa',p_role:'reader',p_active:false,p_teams:[]});await other.auth.signOut();await db.auth.signOut();
}
