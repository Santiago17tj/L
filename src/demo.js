import { CITY_COMUNAS, barriosForComuna } from './data/colombia';

const teams = ['Coordinación', 'Logística', 'Comunicaciones', 'Voluntariado'];
const barrancaComunas = CITY_COMUNAS.Barrancabermeja;
const zones = barrancaComunas.map(c => c.name);
const demoAges = [
  22, 24, 26, 31, 34, 34, 36, 38, 42, 45, 51, 63,
  19, 25, 27, 34, 34, 39, 41, 47, 54, 61, 68, 72,
  21, 28, 30, 33, 34, 37, 44, 49, 56, 62, 66, 70,
];
const participations = ['Sí', 'Sí', 'Tal vez', 'Sí', 'Por confirmar', 'No'];

export function demoData(now = new Date()) {
  const today = new Date(now.toLocaleDateString('en-CA', { timeZone: 'America/Bogota' }) + 'T12:00:00Z');
  const date = offset => {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() + offset);
    return d.toISOString().slice(0, 10);
  };
  const names = [
    'Ana Ejemplo',
    'Daniel Ejemplo',
    'Laura Ejemplo',
    'Andrés Ejemplo',
    'Sofía Ejemplo',
    'Carlos Ejemplo',
    'Valentina Ejemplo',
    'Mateo Ejemplo',
    'Camila Ejemplo',
    'Felipe Ejemplo',
    'Sara Ejemplo',
    'Nicolás Ejemplo',
  ];

  const people = Array.from({ length: 36 }, (_, i) => {
    const zone = zones[i % zones.length];
    const barrios = barriosForComuna(zone);
    const created = date(-Math.floor((35 - i) / 2));
    return {
      id: `demo-person-${i}`,
      name: `${names[i % names.length]} ${i + 1}`,
      phone: `300 000 ${String(1000 + i).slice(-4)}`,
      email: `persona${i + 1}@example.invalid`,
      zone,
      neighborhood: barrios[i % barrios.length] || '',
      age: demoAges[i % demoAges.length],
      team: teams[i % teams.length],
      status: i % 7 === 0 ? 'Inactivo' : i % 3 === 0 ? 'Pendiente' : 'Activo',
      participation: participations[i % participations.length],
      created,
      consent: true,
      consent_at: `${created}T12:00:00Z`,
      consent_purpose: 'Autorización ficticia de demostración',
    };
  });

  const taskTemplates = [
    ['Reunión de coordinación semanal', 'Reunión', -3, 'Verificada', 'Acta firmada por líderes de comuna'],
    ['Preparar jornada de registro', 'Logística', -1, 'Pendiente', 'Confirmar mesas y planillas físicas'],
    ['Revisar autorizaciones vigentes', 'Administración', 0, 'En progreso', 'Validar registros sin correo'],
    ['Distribuir material informativo', '', 0, 'Completada', 'Pendiente verificación del coordinador'],
    ['Actualizar agenda de la semana', '', 1, 'Pendiente', 'Definir puntos de encuentro por barrio'],
    ['Recorrido en Comuna 1 y 2', 'Territorio', 2, 'Pendiente', 'Reunión con líderes comunitarios'],
    ['Consolidar informe semanal', 'Administración', 4, 'En progreso', 'Incluir gráfica de edades y moda'],
    ['Coordinar transporte', 'Logística', 5, 'Pendiente', 'Ruta sector norte y sur'],
    ['Revisar formularios nuevos', '', 8, 'Pendiente', 'Cruzar duplicados de teléfono'],
    ['Organizar punto de atención', 'Logística', 11, 'Pendiente', 'Solicitar permisos del parque'],
    ['Verificar pendientes del mes', 'Coordinación', 14, 'Pendiente', 'Seguimiento a tareas abiertas'],
    ['Cerrar informe mensual', 'Administración', 18, 'Completada', 'Resumen listo para compartir por WhatsApp'],
  ];

  const teamRows = teams.map((name, i) => ({
    id: `demo-team-${i}`,
    name,
    description: 'Equipo ficticio para demostración',
  }));
  const members = teams.map((team, i) => ({
    user_id: `demo-member-${i}`,
    display_name: `Responsable Ejemplo ${i + 1}`,
    email: `miembro${i + 1}@example.invalid`,
    role: i === 0 ? 'coordinator' : 'operator',
    active: true,
    teams: [team],
  }));
  const tasks = taskTemplates.map(([name, category, offset, status, notes], i) => ({
    id: `demo-task-${i}`,
    name,
    category,
    team: teams[i % teams.length],
    zone: zones[i % zones.length],
    due: date(offset),
    status,
    priority: ['Baja', 'Media', 'Alta', 'Urgente'][i % 4],
    assignee_id: members[i % members.length].user_id,
    notes,
  }));

  const zoneRows = barrancaComunas.map(c => ({
    name: c.name,
    municipality: `${c.municipality} · simulación`,
    lat: c.lat,
    lon: c.lon,
    radius: c.radius,
  }));

  return { people, tasks, teams: teamRows, zones: zoneRows, members };
}
