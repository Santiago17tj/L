import {createClient} from 'npm:@supabase/supabase-js@2.119.0';

const defaultOrigin = 'https://nexo-gestion-topaz.vercel.app';
const allowedOrigins = new Set([
  defaultOrigin,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5182',
]);
const corsHeaders = (req: Request) => {
  const reqOrigin = req.headers.get('Origin') || '';
  return {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': allowedOrigins.has(reqOrigin) ? reqOrigin : defaultOrigin,
    'Access-Control-Allow-Headers': 'authorization,apikey,content-type,x-client-info',
    'Access-Control-Allow-Methods': 'POST,OPTIONS',
    'Vary': 'Origin',
  };
};

Deno.serve(async req => {
  const headers = corsHeaders(req);
  const reply = (body: object, status = 200) => new Response(JSON.stringify(body), {headers, status});
  if (req.method === 'OPTIONS') return new Response(null, {headers});
  if (req.method !== 'POST') return reply({error:'Método no permitido.'}, 405);
  const reqOrigin = req.headers.get('Origin');
  if (reqOrigin && !allowedOrigins.has(reqOrigin)) {
    return reply({error:'Abre Nexo Gestión para registrarte.'}, 403);
  }

  let body;
  try {
    const raw = await req.text();
    if (raw.length > 2000) return reply({error:'Solicitud demasiado larga.'}, 400);
    body = JSON.parse(raw);
  } catch {
    return reply({error:'Solicitud inválida.'}, 400);
  }
  const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
  const password = body?.password;
  if (!/^[a-z0-9][a-z0-9_-]{3,29}$/.test(username) ||
      typeof password !== 'string' || password.length < 12 ||
      new TextEncoder().encode(password).length > 72) {
    return reply({error:'Usa un usuario de 4 a 30 caracteres y una contraseña de 12 a 72 bytes.'}, 400);
  }

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    {auth:{persistSession:false, autoRefreshToken:false}});
  const slot = await admin.rpc('nexo_cloud_signup_slot');
  if (slot.error) return reply({error:'El registro no está disponible en este momento.'}, 503);
  if (!slot.data) return reply({error:'Hay muchas solicitudes de registro. Intenta más tarde.'}, 429);

  const {error} = await admin.auth.admin.createUser({
    email: username + '@cuentas.nexo.invalid',
    password,
    email_confirm: true,
  });
  if (error?.code === 'email_exists' || error?.code === 'user_already_exists') {
    return reply({error:'Ese nombre de usuario ya está ocupado.'}, 409);
  }
  if (error) return reply({error:'No se pudo crear la cuenta. Prueba otro usuario o una contraseña más fuerte.'}, 400);
  return reply({created:true}, 201);
});
