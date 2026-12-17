import {createClient} from 'npm:@supabase/supabase-js@2.119.0';
const url=Deno.env.get('SUPABASE_URL')!,key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const defaultOrigin='https://nexo-gestion-topaz.vercel.app';
const allowedOrigins=new Set([defaultOrigin,'http://localhost:5173','http://127.0.0.1:5173','http://127.0.0.1:5182']);
Deno.serve(async req=>{
 const reqOrigin=req.headers.get('Origin')||'';
 const headers={'Content-Type':'application/json','Access-Control-Allow-Origin':allowedOrigins.has(reqOrigin)?reqOrigin:defaultOrigin,'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST,OPTIONS','Vary':'Origin'};
 if(req.method==='OPTIONS')return new Response(null,{headers});
 const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{headers,status});
 if(req.method!=='POST')return reply({error:'Método no permitido'},405);
 const token=req.headers.get('Authorization')?.replace(/^Bearer /,'')||'';
 const admin=createClient(url,key);const {data:auth,error}=await admin.auth.getUser(token);if(error||!auth.user)return reply({error:'Inicia sesión'},401);
 const caller=createClient(url,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:'Bearer '+token}}});
 const {data:member}=await caller.from('nexo_members').select('role,active').eq('user_id',auth.user.id).single();if(!member?.active||member.role!=='admin')return reply({error:'Solo administradores'},403);
 let body;try{if(Number(req.headers.get('Content-Length')||0)>10000)return reply({error:'Solicitud demasiado grande'},400);body=await req.json()}catch{return reply({error:'Solicitud inválida'},400)}
 const {email,name,role,teams}=body;
 if(typeof email!=='string'||email.length>254||!/^\S+@\S+\.\S+$/.test(email)||typeof name!=='string'||name.trim().length<2||name.length>100||!['admin','coordinator','operator','reader'].includes(role)||!Array.isArray(teams)||teams.length>100||teams.some((t:unknown)=>typeof t!=='string'||t.length>80))return reply({error:'Revisa correo, nombre, rol y equipos'},400);
 const password=Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,'0')).join('')+'Aa!';
 const {data:created,error:createError}=await admin.auth.admin.createUser({email:email.trim().toLowerCase(),password,email_confirm:true});
 if(createError)return reply({error:'No se pudo crear. Comprueba que el correo no exista y sea válido.'},400);
 const id=created.user.id;
 const {error:memberError}=await admin.from('nexo_members').insert({user_id:id,display_name:name.trim(),role:'reader',active:false});
 const {error:saveError}=memberError?{error:memberError}:await caller.rpc('nexo_member_save',{p_user:id,p_name:name.trim(),p_role:role,p_active:true,p_teams:teams});
 if(saveError){await admin.from('nexo_team_members').delete().eq('user_id',id);await admin.from('nexo_members').delete().eq('user_id',id);await admin.auth.admin.deleteUser(id);return reply({error:'No se pudo asignar el acceso. Revisa los equipos.'},400)}
 return reply({user_id:id,email:email.trim().toLowerCase(),temporary_password:password});
});
