const storageKey = 'nexo-personal-v1';
const collections = ['people', 'tasks', 'teams', 'zones', 'members', 'events'];

export const readPersonalSnapshot = () => localStorage.getItem(storageKey);

export function personalData(snapshot) {
  if (snapshot === null) {
    return {
      people: [], tasks: [], events: [],
      teams: [{ id: 'personal-general', name: 'General', description: '' }],
      zones: [{ name: 'General', municipality: '', lat: null, lon: null, radius: 2000 }],
      members: [{ user_id: 'personal', display_name: 'Titular', role: 'admin', active: true, teams: [] }],
    };
  }
  const data = JSON.parse(snapshot);
  if (!data || !collections.every(key => Array.isArray(data[key]))) {
    throw Error('No pudimos leer el espacio guardado.');
  }
  return data;
}

export function savePersonalSnapshot(previous, data) {
  const snapshot = JSON.stringify(data);
  if (readPersonalSnapshot() !== previous) {
    throw Error('El espacio cambió en otra pestaña. Exporta los cambios de esta pestaña o vuelve a abrir el espacio para cargar la otra versión.');
  }
  if (snapshot !== previous) localStorage.setItem(storageKey, snapshot);
  return snapshot;
}
