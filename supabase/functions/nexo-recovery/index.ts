import {createClient} from 'npm:@supabase/supabase-js@2.119.0';

declare const EdgeRuntime:{waitUntil(promise:Promise<unknown>):void};

const origin = 'https://nexo-gestion-topaz.vercel.app';
const allowedOrigins = new Set([
  origin,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5182',
]);
const url = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
const mailKey = Deno.env.get('RESEND_API_KEY');
const from = Deno.env.get('NEXO_MAIL_FROM');
const available = Boolean(mailKey && from);
const authOptions = {persistSession:false, autoRefreshToken:false};
const corsHeaders = (req:Request) => {
  const reqOrigin = req.headers.get('Origin') || '';
  return {
    'Content-Type':'application/json',
    'Cache-Control':'no-store',
    'Access-Control-Allow-Origin':allowedOrigins.has(reqOrigin) ? reqOrigin : origin,
    'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info',
    'Access-Control-Allow-Methods':'POST,OPTIONS',
    'Vary':'Origin',
  };
};
const address = (input:unknown) => typeof input==='string' ? input.trim().toLowerCase() : '';
const validEmail = (email:string) => email.length<=254 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email);
const mailbox = (email:string) => validEmail(email) && !email.split('@')[1].endsWith('.invalid');
const loginAddress = (input:unknown) => {
  const login=address(input);
  return /^[a-z0-9][a-z0-9_-]{3,29}$/.test(login) ? login+'@cuentas.nexo.invalid' : login;
};

async function send(to:string,subject:string,instructions:string,route:string,token:string){
  const link = origin+'/#'+route+'='+encodeURIComponent(token);
  const result = await fetch('https://api.resend.com/emails',{
    method:'POST',
    headers:{Authorization:'Bearer '+mailKey,'Content-Type':'application/json'},
    body:JSON.stringify({from,to:[to],subject,text:instructions+'\n\n'+link+'\n\nSi tú no pediste este cambio, ignora el mensaje.'}),
    signal:AbortSignal.timeout(10000),
  });
  if(!result.ok) throw Error('No se pudo enviar el correo. Intenta de nuevo más tarde.');
}

Deno.serve(async req=>{
  const headers = corsHeaders(req);
  const reply = (body:object,status=200) => new Response(JSON.stringify(body),{headers,status});
  if(req.method==='OPTIONS')return new Response(null,{headers});
  if(req.method!=='POST')return reply({error:'Método no permitido.'},405);
  const reqOrigin=req.headers.get('Origin');
  if(reqOrigin&&!allowedOrigins.has(reqOrigin))return reply({error:'Abre Nexo Gestión para continuar.'},403);

  let data;
  try{
    const raw=await req.text();
    if(raw.length>4000)return reply({error:'Solicitud demasiado larga.'},400);
    data=JSON.parse(raw);
  }catch{return reply({error:'Solicitud inválida.'},400)}

  if(data?.action==='availability')return reply({available});
  const admin=createClient(url,serviceKey,{auth:authOptions});
  async function rpc(name:string,args:Record<string,unknown>){
    const {data,error}=await admin.rpc('nexo_recovery_'+name,args);
    if(error)throw Error('No pudimos completar la solicitud. Intenta de nuevo.');
    return data;
  }
  const allowed=(key:string,seconds:number,limit:number)=>rpc('slot',{p_key:key,p_seconds:seconds,p_max:limit});
  const email=address(data?.email);

  try{
    if(data?.action==='request'){
      if(!available)return reply({error:'El correo de recuperación aún no está habilitado.'},503);
      const login=loginAddress(data.login);
      if(!validEmail(login)||!mailbox(email))return reply({error:'Revisa el usuario y el correo de recuperación.'},400);
      // Return the same result for an unmatched pair, rate limiting, and mail-provider errors.
      const deliver=async()=>{
        const target=await rpc('account',{p_login:login,p_email:email});
        if(target&&await allowed('reset:'+target.id,120,1)&&await allowed('send:'+email,3600,6)&&await allowed('outbound',3600,100)){
          const {data:link,error}=await admin.auth.admin.generateLink({type:'recovery',email:target.email});
          const token=link?.properties?.hashed_token;
          if(!error&&token&&link.user?.id===target.id){
            await send(email,'Restablece tu contraseña de Nexo Gestión',
              'Abre este enlace para elegir una nueva contraseña. El enlace es de un solo uso.',
              'restablecer',token);
          }
        }
      };
      EdgeRuntime.waitUntil(deliver().catch(()=>console.error('Password recovery request could not be delivered')));
      return reply({requested:true});
    }

    if(!['status','prepare','verify'].includes(data?.action))return reply({error:'Acción inválida.'},400);
    const jwt=req.headers.get('Authorization')?.replace(/^Bearer\s+/i,'')||'';
    const {data:current,error:authError}=jwt?await admin.auth.getUser(jwt):{data:null,error:true};
    const user=current?.user;
    if(authError||!user?.email)return reply({error:'Inicia sesión para continuar.'},401);

    if(data.action==='status'){
      const verified=await rpc('status',{p_user:user.id});
      return reply({available,email:verified});
    }
    if(data.action==='verify'){
      const ok=await rpc('verify',{p_user:user.id,p_token:typeof data.token==='string'?data.token:''});
      return ok?reply({verified:true}):reply({error:'El enlace venció, ya se usó o pertenece a otra cuenta.'},400);
    }

    if(!available)return reply({error:'El correo de recuperación aún no está habilitado.'},503);
    if(!mailbox(email)||typeof data.password!=='string'||data.password.length>256){
      return reply({error:'Revisa el correo y la contraseña actual.'},400);
    }
    if(!await allowed('verify-password:'+user.id,600,8))return reply({error:'Espera unos minutos antes de intentarlo de nuevo.'},429);
    const auth=createClient(url,anonKey,{auth:authOptions});
    const {data:reauth,error:passwordError}=await auth.auth.signInWithPassword({email:user.email,password:data.password});
    if(passwordError||reauth.user?.id!==user.id)return reply({error:'La contraseña actual no es correcta.'},403);
    await auth.auth.signOut({scope:'local'});
    if(!await allowed('verify:'+user.id,120,1)||!await allowed('send:'+email,3600,6)||!await allowed('outbound',3600,100)){
      return reply({error:'Espera unos minutos antes de solicitar otro correo.'},429);
    }
    const token=await rpc('prepare',{p_user:user.id,p_email:email});
    await send(email,'Confirma tu correo de recuperación de Nexo Gestión',
      'Abre este enlace con tu sesión de Nexo iniciada y confirma el correo. Vence en 30 minutos.',
      'confirmar-correo',token);
    return reply({sent:true});
  }catch{
    return reply({error:'No pudimos completar la solicitud de correo. Intenta de nuevo.'},503);
  }
});
