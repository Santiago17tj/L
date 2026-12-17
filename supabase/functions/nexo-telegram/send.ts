export async function sendJob(job:any,s:any,request:typeof fetch){
 const date=new Date().toLocaleDateString('es-CO',{timeZone:'America/Bogota'});
 const text=`Nexo Gestión · ${date} | Personas: ${s.people} (${s.active} activas) | Actividades: ${s.tasks} | Completadas: ${s.done} | Abiertas: ${s.tasks-s.done} | Vencidas: ${s.overdue}`;
 let url,body,headers:any={'Content-Type':'application/json'};
 if(job.channel==='telegram'){url=`https://api.telegram.org/bot${job.token}/sendMessage`;body={chat_id:job.destination,text,link_preview_options:{is_disabled:true}}}
 else if(job.channel==='whatsapp'){url=`https://graph.facebook.com/v27.0/${job.options.phone_id}/messages`;headers.Authorization=`Bearer ${job.token}`;body={messaging_product:'whatsapp',to:job.destination,type:'template',template:{name:job.options.template,language:{code:job.options.language},components:[{type:'body',parameters:[{type:'text',text}]}]}}}
 else return 'Canal inválido';
 const response=await request(url,{method:'POST',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(15000),redirect:'error'});
 const result=await response.json();
 if(response.ok&&(job.channel==='telegram'?result.ok:result.messages?.[0]?.id))return 'Aceptado por el proveedor';
 return `Rechazado por el proveedor (HTTP ${response.status}; código ${job.channel==='telegram'?result.error_code:result.error?.code||'desconocido'}). Revisa configuración y permisos.`;
}
