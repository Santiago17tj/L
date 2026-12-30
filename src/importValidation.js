import Papa from 'papaparse';

const normalize = s =>
  String(s ?? '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[_ ]+/g, ' ');

const aliases = {
  nombre: 'name',
  name: 'name',
  telefono: 'phone',
  phone: 'phone',
  correo: 'email',
  email: 'email',
  zona: 'zone',
  zone: 'zone',
  comuna: 'zone',
  'comuna / zona': 'zone',
  'comuna zona': 'zone',
  barrio: 'neighborhood',
  'barrio / vereda': 'neighborhood',
  vereda: 'neighborhood',
  neighborhood: 'neighborhood',
  edad: 'age',
  age: 'age',
  equipo: 'team',
  team: 'team',
  estado: 'status',
  status: 'status',
  confirmacion: 'participation',
  'confirmacion de participacion': 'participation',
  participacion: 'participation',
  asistencia: 'participation',
  participation: 'participation',
  consentimiento: 'consent',
  consent: 'consent',
  'fecha consentimiento': 'consent_at',
  'consent at': 'consent_at',
  finalidad: 'consent_purpose',
  'consent purpose': 'consent_purpose',
};

export function parseCSV(text) {
  const result = Papa.parse(text.replace(/^\uFEFF/, ''), { skipEmptyLines: 'greedy' });
  if (result.errors.length) throw Error('El CSV tiene comillas o filas mal formadas.');
  return result.data;
}

export function validateImport(matrix, { teams, zones, existing = [], now = new Date() }) {
  if (!matrix.length) throw Error('El archivo está vacío.');
  if (matrix.length > 501) throw Error('El máximo es 500 filas por lote.');

  const headers = matrix[0].map(x => aliases[normalize(x)]);
  if (headers.some(x => !x) || new Set(headers).size !== headers.length) {
    throw Error('Hay columnas desconocidas o repetidas. Usa la plantilla.');
  }

  for (const col of ['name', 'phone', 'zone', 'team', 'consent', 'consent_at', 'consent_purpose']) {
    if (!headers.includes(col)) throw Error('Falta una columna obligatoria: ' + col);
  }

  const seen = new Set(
    existing
      .filter(r => String(r.email || '').trim())
      .map(r => r.team + '|' + r.email.trim().toLowerCase())
  );
  const seenPhonesNoEmail = new Set(
    existing
      .filter(r => !String(r.email || '').trim())
      .map(r => r.team + '|' + String(r.phone || '').replace(/[^0-9]/g, ''))
  );

  const rows = matrix
    .slice(1)
    .filter(row => row.some(v => String(v ?? '').trim()))
    .map((row, i) => {
      const data = Object.fromEntries(headers.map((key, j) => [key, String(row[j] ?? '').trim()]));
      data.email = (data.email || '').trim().toLowerCase();
      const errors = [];

      if (row.length !== headers.length) errors.push('Cantidad de columnas incorrecta');
      if (data.name.length < 3 || data.name.length > 100) {
        errors.push('Nombre entre 3 y 100 caracteres');
      }

      const phoneDigits = data.phone.replace(/[^0-9]/g, '');
      if (
        !/^[+0-9() .-]{7,35}$/.test(data.phone) ||
        phoneDigits.length < 7 ||
        phoneDigits.length > 15
      ) {
        errors.push('Teléfono inválido');
      }

      if (data.email) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) || data.email.length > 254) {
          errors.push('Correo inválido');
        }
      }

      if (!teams.includes(data.team)) errors.push('Equipo inexistente o sin acceso');
      if (!zones.includes(data.zone)) errors.push('Comuna / Zona inexistente');

      data.neighborhood = (data.neighborhood || '').trim();
      if (data.neighborhood.length > 100) {
        errors.push('Barrio demasiado largo (máx. 100 caracteres)');
      }

      if (data.age !== undefined && data.age !== '') {
        const parsedAge = Number(data.age);
        if (!Number.isInteger(parsedAge) || parsedAge < 14 || parsedAge > 120) {
          errors.push('Edad inválida (14 a 120)');
        }
        data.age = parsedAge;
      } else {
        data.age = null;
      }

      data.status = data.status || 'Activo';
      if (!['Activo', 'Pendiente', 'Inactivo'].includes(data.status)) {
        errors.push('Estado inválido');
      }

      const rawParticipation = normalize(data.participation || '');
      const participationMap = {
        '': 'Por confirmar',
        'por confirmar': 'Por confirmar',
        si: 'Sí',
        'tal vez': 'Tal vez',
        talvez: 'Tal vez',
        no: 'No',
      };
      if (!(rawParticipation in participationMap)) {
        errors.push('Confirmación inválida (Sí, Tal vez, No)');
      } else {
        data.participation = participationMap[rawParticipation];
      }

      data.consent = ['si', 'true', '1'].includes(normalize(data.consent));
      if (!data.consent) errors.push('Debe existir consentimiento');

      const date = /^\d{4}-\d{2}-\d{2}$/.test(data.consent_at)
        ? new Date(data.consent_at + 'T12:00:00Z')
        : null;
      if (
        !date ||
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== data.consent_at ||
        data.consent_at > now.toLocaleDateString('en-CA', { timeZone: 'America/Bogota' })
      ) {
        errors.push('Fecha de consentimiento inválida o futura');
      }

      if (data.consent_purpose.length < 5 || data.consent_purpose.length > 500) {
        errors.push('Indica la finalidad autorizada');
      }

      if (data.email) {
        const id = data.team + '|' + data.email;
        if (seen.has(id)) errors.push('Correo duplicado dentro del equipo');
        seen.add(id);
      } else if (phoneDigits.length >= 7) {
        const phoneId = data.team + '|' + phoneDigits;
        if (seenPhonesNoEmail.has(phoneId)) {
          errors.push('Teléfono duplicado sin correo dentro del equipo');
        }
        seenPhonesNoEmail.add(phoneId);
      }

      return {
        line: i + 2,
        data: {
          ...data,
          consent_at: date && !Number.isNaN(date.getTime()) ? date.toISOString() : null,
        },
        errors,
      };
    });

  return rows;
}
