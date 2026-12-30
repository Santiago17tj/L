export function reportText(people,tasks,date=new Date()){
 const today=date.toLocaleDateString('en-CA',{timeZone:'America/Bogota'}),active=people.filter(p=>p.status==='Activo').length,closed=t=>t.status==='Completada'||t.status==='Verificada',done=tasks.filter(closed).length,late=tasks.filter(t=>!closed(t)&&t.due<today).length;
 return `Nexo Gestión · ${date.toLocaleDateString('es-CO',{timeZone:'America/Bogota'})}\nPersonas: ${people.length} (${active} activas)\nActividades: ${tasks.length}\nCompletadas: ${done}\nAbiertas: ${tasks.length-done}\nVencidas: ${late}\nResumen de los registros accesibles para esta cuenta. No incluye datos de contacto.`;
}
