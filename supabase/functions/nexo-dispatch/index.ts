import {createClient} from 'npm:@supabase/supabase-js@2.119.0';
import {sendJob} from './send.ts';
const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
Deno.serve(async req=>{
 if(req.method!=='POST')return new Response('Denied',{status:403});
 const {data:authorized,error:authError}=await db.rpc('nexo_dispatch_authorized',{p_secret:req.headers.get('x-dispatch-secret')||''});
 if(authError||!authorized)return new Response('Denied',{status:403});
 const {data,error}=await db.rpc('nexo_dispatch_claim');if(error)return new Response('Claim failed',{status:500});
 for(const job of data.jobs){let status;try{status=await sendJob(job,data.summary,fetch)}catch{status='Resultado incierto: tiempo agotado o conexión interrumpida. Revisa el canal.'}const {error:resultError}=await db.rpc('nexo_dispatch_result',{p_channel:job.channel,p_attempt:job.attempt,p_status:status});if(resultError)return new Response('Status failed',{status:500})}
 return Response.json({processed:data.jobs.length});
});
