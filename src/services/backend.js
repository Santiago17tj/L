import {createClient} from '@supabase/supabase-js';
const url=import.meta.env.VITE_SUPABASE_URL;
const key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const backend=url&&key?createClient(url,key):null;
export const recoveryClient=()=>createClient(url,key,{
 auth:{storageKey:'nexo-password-recovery',persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
});

export async function recovery(action,fields={}){
 const {data,error}=await backend.functions.invoke('nexo-recovery',{body:{action,...fields}});
 if(error){
  const problem=await error.context?.json?.().catch(()=>null);
  throw Error(problem?.error||'No pudimos completar la solicitud. Intenta de nuevo.');
 }
 return data;
}
export async function membership(){
 const {data:user,error:authError}=await backend.auth.getUser();
 if(authError||!user.user)throw new Error('Vuelve a iniciar sesión.');
 const {data,error}=await backend.from('nexo_members').select('role,active,display_name').eq('user_id',user.user.id).single();
 if(error&&error.code!=='PGRST116')throw Error('No pudimos consultar tu acceso.');
 return data?.active?{...data,user:user.user}:null;
}
const tables={people:'nexo_people',tasks:'nexo_tasks',teams:'nexo_teams',zones:'nexo_zones'};
function tableFor(kind,spaceId){if(!tables[kind])throw new Error('Tabla no válida');return spaceId?'nexo_cloud_'+kind:tables[kind]}
const scoped=(query,spaceId)=>spaceId?query.eq('space_id',spaceId):query;
export async function listRecords(kind,spaceId){
 const rows=[];
 for(let offset=0;;offset+=500){
  const query=backend.from(tableFor(kind,spaceId)).select('*').order(kind==='zones'?'name':'id').range(offset,offset+499);
  const {data,error}=await scoped(query,spaceId);
  if(error)throw new Error('No se pudieron cargar los datos. Intenta de nuevo.');
  rows.push(...data);if(data.length<500)return rows;
 }
}
export async function saveRecord(kind,record,id,version,spaceId){
 const table=backend.from(tableFor(kind,spaceId));
 let query=id?scoped(table.update(record).eq(kind==='zones'?'name':'id',id),spaceId):table.insert(spaceId?{...record,space_id:spaceId}:record);
 if(id&&version)query=query.eq('updated_at',version);
 const {data,error}=await query.select().single();
 if(error)throw new Error(error.code==='PGRST204'?'Falta aplicar la migración database/barrancabermeja_upgrades.sql en el SQL Editor de Supabase para guardar los nuevos campos.':error.code==='PGRST116'?'El registro cambió o ya no tienes permiso. Recarga antes de editar.':error.code==='23505'?'Ya existe ese nombre o correo dentro del equipo.':'No se guardó el cambio. Revisa los datos, el responsable y tus permisos.');
 return data;
}
export async function removeRecord(kind,id,spaceId){
 const idColumn=kind==='zones'?'name':'id';
 const query=backend.from(tableFor(kind,spaceId)).delete().eq(idColumn,id).select(idColumn);
 const {data,error}=await scoped(query,spaceId).single();
 if(error||!data)throw new Error('No se pudo eliminar el registro. Revisa tus permisos.');
}

export async function rpc(name,args){const {data,error}=await backend.rpc(name,args);if(error)throw new Error(error.message||'No se pudo completar la operación.');return data}
export async function directory(spaceId){return spaceId?rpc('nexo_cloud_directory',{p_space:spaceId}):rpc('nexo_directory')}

export async function importRecords(rows,spaceId){
 if(!spaceId)return rpc('nexo_import_people',{p_rows:rows});
 return rpc('nexo_cloud_import_people',{p_space:spaceId,p_rows:rows});
}

export const accountSuffix='@cuentas.nexo.invalid';
export const loginEmail=input=>{
 const value=input.trim().toLowerCase();
 return value.includes('@')?value:value+accountSuffix;
};

export async function listSpaces(userId){
 const {data,error}=await backend.from('nexo_cloud_members')
  .select('role,display_name,space:nexo_cloud_spaces(id,name,owner_id)').eq('user_id',userId);
 if(error)throw Error('No pudimos cargar tus espacios.');
 return data.map(({space,role,display_name})=>({...space,role,display_name}));
}

export async function listConsentHistory(personId,spaceId=null){
 if(!backend||!personId)return [];
 const {data,error}=await backend
  .from(spaceId?'nexo_cloud_consent_records':'nexo_consent_records')
  .select('id,recorded_at,consent_at,purpose')
  .eq('person_id',personId)
  .order('id',{ascending:false})
  .limit(20);
 if(error||!Array.isArray(data))return [];
 return data;
}
