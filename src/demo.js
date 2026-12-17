const teams=['Coordinación','Logística','Comunicaciones','Voluntariado'],zones=['Centro','Norte','Sur','Oriente','Occidente'];
export function demoData(now=new Date()){
 const today=new Date(now.toLocaleDateString('en-CA',{timeZone:'America/Bogota'})+'T12:00:00Z');
 const date=offset=>{const d=new Date(today);d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10)};
 const names=['Ana Ejemplo','Daniel Ejemplo','Laura Ejemplo','Andrés Ejemplo','Sofía Ejemplo','Carlos Ejemplo','Valentina Ejemplo','Mateo Ejemplo','Camila Ejemplo','Felipe Ejemplo','Sara Ejemplo','Nicolás Ejemplo'];
 const people=Array.from({length:36},(_,i)=>({id:`demo-person-${i}`,name:names[i%names.length]+` ${i+1}`,phone:'000 000 0000',email:`persona${i+1}@example.invalid`,zone:zones[i%5],team:teams[i%4],status:i%7===0?'Inactivo':i%3===0?'Pendiente':'Activo',created:date(-Math.floor((35-i)/2)),consent:true}));
 const tasks=['Reunión de coordinación','Preparar jornada de registro','Revisar autorizaciones','Distribuir material','Actualizar agenda','Capacitación del equipo','Consolidar informe semanal','Coordinar transporte','Revisar formularios','Organizar punto de atención','Verificar pendientes','Cerrar informe de jornada'].map((name,i)=>({id:`demo-task-${i}`,name,category:['Reunión','Logística','Administración'][i%3],team:teams[i%4],due:date(i-4),status:['Completada','Pendiente','En progreso'][i%3]}));
 const teamRows=teams.map((name,i)=>({id:'demo-team-'+i,name,description:'Equipo ficticio para demostración'}));
 const members=teams.map((team,i)=>({user_id:'demo-member-'+i,display_name:'Responsable Ejemplo '+(i+1),email:`miembro${i+1}@example.invalid`,role:i===0?'coordinator':'operator',active:true,teams:[team]}));
 const zoneRows=zones.map((name,i)=>({name,municipality:'Bogotá · ubicación ficticia de demostración',lat:4.65+[0,.04,-.04,0,0][i],lon:-74.1+[0,0,0,.04,-.04][i],radius:1800}));
 return {people:people.map(p=>({...p,consent_at:p.created+'T12:00:00Z',consent_purpose:'Autorización ficticia de demostración'})),tasks:tasks.map((t,i)=>({...t,priority:['Baja','Media','Alta','Urgente'][i%4],assignee_id:members[i%4].user_id})),teams:teamRows,zones:zoneRows,members};
}
