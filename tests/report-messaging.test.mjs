import test from 'node:test';
import assert from 'node:assert/strict';
import {reportText} from '../src/report.js';
import {sendJob} from '../supabase/functions/nexo-dispatch/send.ts';
test('summary excludes personal information and counts only overdue open tasks',()=>{
 const text=reportText([{name:'Private name',email:'private@example.com',status:'Activo'}],[{due:'2026-11-01',status:'Completada'},{due:'2026-11-14',status:'Pendiente'},{due:'2026-11-15',status:'Pendiente'}],new Date('2026-11-15T15:00:00Z'));
 assert.match(text,/Personas: 1 \(1 activas\)/);assert.match(text,/Vencidas: 1/);assert.ok(!text.includes('Private'));assert.ok(!text.includes('@'));
});
const summary={people:4,active:3,tasks:5,done:2,overdue:1};
test('Telegram uses destination and plain aggregated text',async()=>{
 const result=await sendJob({channel:'telegram',destination:'-100123',token:'fake'},summary,async(url,options)=>{assert.equal(url,'https://api.telegram.org/botfake/sendMessage');const body=JSON.parse(options.body);assert.equal(body.chat_id,'-100123');assert.match(body.text,/Abiertas: 3/);assert.equal(body.parse_mode,undefined);return Response.json({ok:true})});assert.equal(result,'Aceptado por el proveedor');
});
test('WhatsApp uses approved template with exactly one body parameter',async()=>{
 const result=await sendJob({channel:'whatsapp',destination:'573001234567',token:'fake',options:{phone_id:'123',template:'nexo_reporte',language:'es'}},summary,async(url,options)=>{assert.match(url,/v27.0\/123\/messages$/);const body=JSON.parse(options.body);assert.equal(body.type,'template');assert.equal(body.template.components[0].parameters.length,1);return Response.json({messages:[{id:'accepted'}]})});assert.equal(result,'Aceptado por el proveedor');
});
test('failure does not leak provider tokens or report acceptance',async()=>{
 const result=await sendJob({channel:'telegram',destination:'123',token:'sensitive'},summary,async()=>Response.json({error_code:401,description:'sensitive'},{status:401}));assert.match(result,/Rechazado/);assert.ok(!result.includes('sensitive'));
});
