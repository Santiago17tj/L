import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { backend } from './services/backend';

const actions = {
  INSERT: 'Creación',
  UPDATE: 'Edición',
  DELETE: 'Eliminación',
};

const entities = {
  nexo_people: 'Persona',
  nexo_tasks: 'Actividad',
  nexo_teams: 'Equipo',
  nexo_members: 'Usuario',
  nexo_team_members: 'Acceso de equipo',
  nexo_zones: 'Zona',
};

const fieldLabels = {
  name: 'Nombre',
  phone: 'Teléfono',
  email: 'Correo',
  zone: 'Comuna / Zona',
  neighborhood: 'Barrio',
  age: 'Edad',
  participation: 'Confirmación',
  team: 'Equipo',
  status: 'Estado',
  consent: 'Consentimiento',
  consent_at: 'Fecha autorización',
  consent_purpose: 'Finalidad',
  consent_revoked_at: 'Revocación',
  category: 'Categoría',
  due: 'Fecha',
  priority: 'Prioridad',
  assignee_id: 'Responsable',
  notes: 'Notas',
  description: 'Descripción',
  municipality: 'Municipio',
  lat: 'Latitud',
  lon: 'Longitud',
  radius: 'Radio',
  display_name: 'Nombre visible',
  role: 'Rol',
  active: 'Acceso activo',
  teams: 'Equipos',
  team_id: 'Equipo',
};

const isUuid = value => /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(String(value || ''));

export default function Audit({
  local,
  events = [],
  spaceId,
  people = [],
  tasks = [],
  teams = [],
  members = [],
}) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  const [action, setAction] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [teamFilter, setTeamFilter] = useState('');
  const [search, setSearch] = useState('');

  async function load(append = false) {
    setBusy(true);
    setError('');
    try {
      if (local) {
        setRows(events.filter(e => !action || e.action === action));
        setMore(false);
        return;
      }
      let q = backend
        .from(spaceId ? 'nexo_cloud_audit' : 'nexo_audit_events')
        .select('*')
        .order('id', { ascending: false })
        .limit(100);
      if (spaceId) q = q.eq('space_id', spaceId);
      if (action) q = q.eq('action', action);
      if (append && rows.length) q = q.lt('id', rows.at(-1).id);
      const { data, error: queryError } = await q;
      if (queryError) throw queryError;
      setRows(r => (append ? [...r, ...data] : data));
      setMore(data.length === 100);
    } catch {
      setError('No se pudo cargar el historial. Comprueba tu acceso.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    load();
  }, [action, local, events, spaceId]);

  function resolveRecord(row) {
    const id = String(row.record_id || '');
    let label = '';
    if (row.entity === 'nexo_people') {
      label = people.find(p => String(p.id) === id)?.name || '';
    } else if (row.entity === 'nexo_tasks') {
      label = tasks.find(t => String(t.id) === id)?.name || '';
    } else if (row.entity === 'nexo_teams') {
      label = teams.find(t => String(t.id) === id)?.name || '';
    } else if (row.entity === 'nexo_members' || row.entity === 'nexo_team_members') {
      label = members.find(m => String(m.user_id) === id)?.display_name || '';
    } else if (row.entity === 'nexo_zones') {
      label = id;
    }

    const shortId = isUuid(id) ? id.slice(0, 8) : id;
    if (label && label !== id) {
      return { primary: label, secondary: isUuid(id) ? `ID ${shortId}` : '' };
    }
    if (isUuid(id)) {
      return {
        primary: row.action === 'DELETE' ? 'Registro eliminado' : 'Registro',
        secondary: `ID ${shortId}`,
      };
    }
    return { primary: id || 'Sin referencia', secondary: '' };
  }

  const formatFields = fields =>
    (fields || []).map(f => fieldLabels[f] || f).join(', ');

  const teamNames = [...new Set([...teams.map(t => t.name), ...rows.map(r => r.team).filter(Boolean)])];

  const filteredRows = rows.filter(r => {
    if (entityFilter) {
      if (entityFilter === 'nexo_members') {
        if (r.entity !== 'nexo_members' && r.entity !== 'nexo_team_members') return false;
      } else if (r.entity !== entityFilter) {
        return false;
      }
    }
    if (teamFilter && (r.team || '') !== teamFilter) return false;
    const query = search.trim().toLowerCase();
    if (query) {
      const resolved = resolveRecord(r);
      const text = `${r.actor_name} ${resolved.primary} ${r.record_id} ${r.team || ''} ${formatFields(r.changed_fields)}`.toLowerCase();
      if (!text.includes(query)) return false;
    }
    return true;
  });

  const hasFilters = Boolean(action || entityFilter || teamFilter || search.trim());

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Historial de cambios</h1>
          <p>
            {local
              ? 'Cambios registrados en este espacio.'
              : 'El administrador ve todo. Cada coordinador ve los cambios de sus equipos.'}
          </p>
        </div>
      </div>

      <section className="panel settings-panel">
        <div className="toolbar filter-toolbar audit-toolbar">
          <div className="searchbox">
            <Search size={18} />
            <input
              placeholder="Buscar por autor, registro o campo..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              aria-label="Buscar en historial"
            />
          </div>

          <label className="inline-filter">
            Tipo de cambio
            <select value={action} onChange={e => setAction(e.target.value)}>
              <option value="">Todos</option>
              {Object.entries(actions).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>

          <select
            value={entityFilter}
            onChange={e => setEntityFilter(e.target.value)}
            aria-label="Filtrar por tipo de registro"
          >
            <option value="">Todos los registros</option>
            <option value="nexo_people">Persona</option>
            <option value="nexo_tasks">Actividad</option>
            <option value="nexo_teams">Equipo</option>
            <option value="nexo_zones">Zona</option>
            <option value="nexo_members">Usuario</option>
          </select>

          <select
            value={teamFilter}
            onChange={e => setTeamFilter(e.target.value)}
            aria-label="Filtrar historial por equipo"
          >
            <option value="">Todos los equipos</option>
            {teamNames.map(name => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setAction('');
                setEntityFilter('');
                setTeamFilter('');
                setSearch('');
              }}
            >
              Limpiar filtros
            </button>
          )}

          <button className="secondary" disabled={busy} onClick={() => load()}>
            Actualizar historial
          </button>
        </div>

        <p role="status">{error || (busy && 'Cargando…')}</p>

        <div className="table-scroll">
          <table className="responsive-table">
            <thead>
              <tr>
                <th>FECHA</th>
                <th>AUTOR</th>
                <th>TIPO</th>
                <th>REGISTRO</th>
                <th>EQUIPO</th>
                <th>CAMPOS</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map(r => {
                const resolved = resolveRecord(r);
                return (
                  <tr key={r.id}>
                    <td data-label="Fecha">
                      {new Date(r.occurred_at).toLocaleString('es-CO', {
                        timeZone: 'America/Bogota',
                      })}
                    </td>
                    <td data-label="Autor">{r.actor_name}</td>
                    <td data-label="Tipo">
                      {actions[r.action]} · {entities[r.entity] || r.entity}
                    </td>
                    <td data-label="Registro">
                      <div className="strong-cell">{resolved.primary}</div>
                      {resolved.secondary && <small className="muted">{resolved.secondary}</small>}
                    </td>
                    <td data-label="Equipo">{r.team || 'Administración'}</td>
                    <td data-label="Campos">{formatFields(r.changed_fields) || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {!filteredRows.length && !busy && (
          <p className="empty">No hay cambios para mostrar.</p>
        )}
        {more && (
          <button className="secondary" disabled={busy} onClick={() => load(true)}>
            Cargar anteriores
          </button>
        )}
      </section>
    </>
  );
}
