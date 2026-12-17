export function reportText(people,tasks,date=new Date()){
 const today=date.toLocaleDateString('en-CA',{timeZone:'America/Bogota'}),active=people.filter(p=>p.status==='Activo').length,done=tasks.filter(t=>t.status==='Completada').length,late=tasks.filter(t=>t.status!=='Completada'&&t.due<today).length;
 return `Nexo Gestión · ${date.toLocaleDateString('es-CO',{timeZone:'America/Bogota'})}\nPersonas: ${people.length} (${active} activas)\nActividades: ${tasks.length}\nCompletadas: ${done}\nAbiertas: ${tasks.length-done}\nVencidas: ${late}\nResumen de los registros accesibles para esta cuenta. No incluye datos de contacto.`;
}
