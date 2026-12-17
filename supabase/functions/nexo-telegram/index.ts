import {createClient} from 'npm:@supabase/supabase-js@2.119.0';
import {telegram,discoverChats,validToken} from './telegram.ts';
import {sendJob} from './send.ts';
const url=Deno.env.get('SUPABASE_URL')!,key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const defaultOrigin='https://nexo-gestion-topaz.vercel.app';
const allowedOrigins=new Set([defaultOrigin,'http://localhost:5173','http://127.0.0.1:5173','http://127.0.0.1:5182']);
Deno.serve(async req=>{
 const reqOrigin=req.headers.get('Origin')||'';
 const headers={'Content-Type':'application/json','Access-Control-Allow-Origin':allowedOrigins.has(reqOrigin)?reqOrigin:defaultOrigin,'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST,OPTIONS','Vary':'Origin'};
 const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});if(req.method==='OPTIONS')return new Response(null,{headers});if(req.method!=='POST')return reply({error:'Método no permitido'},405);
 const admin=createClient(url,key);const jwt=req.headers.get('Authorization')?.replace(/^Bearer /,'')||'';const {data:auth,error:authError}=await admin.auth.getUser(jwt);if(authError||!auth.user)return reply({error:'Vuelve a iniciar sesión.'},401);
 const {data:member}=await admin.from('nexo_members').select('role,active').eq('user_id',auth.user.id).single();if(!member?.active||member.role!=='admin')return reply({error:'Solo un administrador puede conectar Telegram.'},403);
 let body;try{body=await req.json()}catch{return reply({error:'Solicitud inválida'},400)}
 if(!['verify','discover','destination','test_report'].includes(body.action))return reply({error:'Acción inválida'},400);
 const supplied=typeof body.token==='string'?body.token.trim():'';
 if(supplied&&!validToken(supplied))return reply({error:'Revisa el token de BotFather.'},400);
 if(body.action==='test_report'){
  if(body.confirm!==true)return reply({error:'Confirma el envío al destino guardado.'},400);
  const {data:job,error}=await admin.rpc('nexo_telegram_service',{p_test:true});if(error)return reply({error:'Guarda primero la conexión. Si acabas de probar, espera 30 segundos.'},400);
  let result;try{result=await sendJob({channel:'telegram',token:job.token,destination:job.destination},job.summary,fetch)}catch{result='Resultado incierto: conexión interrumpida. Revisa Telegram antes de repetir.'}
  const {error:saveError}=await admin.rpc('nexo_telegram_result',{p_attempt:job.attempt,p_status:result});
  if(saveError)return reply({error:'La solicitud se procesó, pero no se pudo registrar el resultado. Revisa Telegram antes de repetir.'},500);
  return reply({status:result});
 }
 let token=supplied;if(!token){const {data:config,error}=await admin.rpc('nexo_telegram_service',{p_test:false});if(error)return reply({error:'Introduce primero el token del bot.'},400);token=config.token}
 try{
  if(body.action==='verify'){const bot=await telegram(token,'getMe');return reply({bot:{username:bot.username,name:bot.first_name}})}
  if(body.action==='discover')return reply(await discoverChats(token));
  if(typeof body.destination!=='string'||!/^(-?[0-9]+|@[A-Za-z0-9_]{5,})$/.test(body.destination))return reply({error:'Chat ID inválido.'},400);
  const chat=await telegram(token,'getChat',{chat_id:body.destination});return reply({chat:{id:String(chat.id),name:chat.title||chat.first_name||chat.username||String(chat.id)}});
 }catch(e){return reply({error:e instanceof Error?e.message:'No se pudo comprobar Telegram.'},400)}
});
