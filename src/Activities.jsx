import React, { useState } from 'react';
import {
  Plus,
  Search,
  Download,
  Pencil,
  Trash2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  AlertTriangle,
  Play,
  Check,
  RotateCcw,
} from 'lucide-react';

const NEXT_STATUS = {
  Pendiente: 'En progreso',
  'En progreso': 'Completada',
  Completada: 'Pendiente',
};

export default function Activities({
  tasks,
  teams,
  zones = [],
  members,
  currentUserId,
  canWrite,
  canDelete,
  today,
  fmt,
  downloadCSV,
  onNew,
  onEdit,
  onDelete,
  onQuickStatus,
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [priorityFilter, setPriorityFilter] = useState('Todas');
  const [teamFilter, setTeamFilter] = useState('');
  const [zoneFilter, setZoneFilter] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('');

  const activeMembers = members.filter(m => m.active);
  const memberName = id => members.find(m => m.user_id === id)?.display_name || 'Sin asignar';

  const openCount = tasks.filter(t => t.status !== 'Completada').length;
  const completedCount = tasks.filter(t => t.status === 'Completada').length;
  const overdueCount = tasks.filter(t => t.status !== 'Completada' && t.due < today).length;

  const hasFilters = Boolean(
    search.trim() ||
      statusFilter !== 'Todos' ||
      priorityFilter !== 'Todas' ||
      teamFilter ||
      zoneFilter ||
      assigneeFilter
  );

  const filteredTasks = tasks.filter(t => {
    const query = search.trim().toLowerCase();
    if (query) {
      const hay = `${t.name} ${t.category} ${t.team} ${t.zone || ''} ${t.notes || ''} ${memberName(t.assignee_id)}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    if (statusFilter === 'Abiertas' && t.status === 'Completada') return false;
    else if (statusFilter === 'Vencidas' && (t.status === 'Completada' || t.due >= today)) return false;
    else if (
      statusFilter !== 'Todos' &&
      statusFilter !== 'Abiertas' &&
      statusFilter !== 'Vencidas' &&
      t.status !== statusFilter
    ) {
      return false;
    }
    if (priorityFilter !== 'Todas' && (t.priority || 'Media') !== priorityFilter) return false;
    if (teamFilter && t.team !== teamFilter) return false;
    if (zoneFilter && (t.zone || '') !== zoneFilter) return false;
    if (assigneeFilter === '__mine' && t.assignee_id !== currentUserId) return false;
    if (assigneeFilter === '__unassigned' && t.assignee_id) return false;
    if (
      assigneeFilter &&
      assigneeFilter !== '__mine' &&
      assigneeFilter !== '__unassigned' &&
      t.assignee_id !== assigneeFilter
    ) {
      return false;
    }
    return true;
  });

  function clearFilters() {
    setSearch('');
    setStatusFilter('Todos');
    setPriorityFilter('Todas');
    setTeamFilter('');
    setZoneFilter('');
    setAssigneeFilter('');
  }

  function exportFiltered() {
    const rows = filteredTasks.map(t => ({
      ...t,
      assignee_name: memberName(t.assignee_id),
      priority_label: t.priority || 'Media',
      zone_label: t.zone || '',
      notes_text: t.notes || '',
    }));
    downloadCSV(
      rows,
      [
        ['Actividad', 'name'],
        ['Categoría', 'category'],
        ['Equipo', 'team'],
        ['Zona', 'zone_label'],
        ['Responsable', 'assignee_name'],
        ['Prioridad', 'priority_label'],
        ['Fecha', 'due'],
        ['Estado', 'status'],
        ['Notas', 'notes_text'],
      ],
      'nexo-actividades.csv'
    );
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">PLANIFICACIÓN</div>
          <h1>Actividades</h1>
          <p>Responsables, fechas y estado del trabajo.</p>
        </div>
        <button className="primary" onClick={onNew}>
          <Plus size={17} />
          Nueva actividad
        </button>
      </div>

      <div className="summary-inline">
        <span>
          <CalendarDays size={17} />
          {tasks.length} actividades
        </span>
        <span>
          <Clock3 size={17} />
          {openCount} abiertas
        </span>
        <span>
          <CheckCircle2 size={17} />
          {completedCount} completadas
        </span>
        {overdueCount > 0 && (
          <span className="summary-alert">
            <AlertTriangle size={17} />
            {overdueCount} vencidas
          </span>
        )}
      </div>

      <section className="panel table-panel">
        <div className="toolbar filter-toolbar">
          <div className="searchbox">
            <Search size={18} />
            <input
              placeholder="Buscar actividad, zona o notas..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              aria-label="Buscar actividades"
            />
          </div>

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            aria-label="Filtrar actividades por estado"
          >
            <option value="Todos">Todos</option>
            <option value="Abiertas">Abiertas</option>
            <option value="Pendiente">Pendiente</option>
            <option value="En progreso">En progreso</option>
            <option value="Completada">Completada</option>
            <option value="Vencidas">Vencidas</option>
          </select>

          <select
            value={priorityFilter}
            onChange={e => setPriorityFilter(e.target.value)}
            aria-label="Filtrar por prioridad"
          >
            <option value="Todas">Todas</option>
            <option value="Urgente">Urgente</option>
            <option value="Alta">Alta</option>
            <option value="Media">Media</option>
            <option value="Baja">Baja</option>
          </select>

          <select
            value={teamFilter}
            onChange={e => setTeamFilter(e.target.value)}
            aria-label="Filtrar actividades por equipo"
          >
            <option value="">Todos los equipos</option>
            {teams.map(team => (
              <option key={team} value={team}>
                {team}
              </option>
            ))}
          </select>

          <select
            value={zoneFilter}
            onChange={e => setZoneFilter(e.target.value)}
            aria-label="Filtrar actividades por zona"
          >
            <option value="">Todas las zonas</option>
            {zones.map(zone => (
              <option key={zone} value={zone}>
                {zone}
              </option>
            ))}
          </select>

          <select
            value={assigneeFilter}
            onChange={e => setAssigneeFilter(e.target.value)}
            aria-label="Filtrar por responsable"
          >
            <option value="">Todos</option>
            {currentUserId && <option value="__mine">Mis actividades</option>}
            <option value="__unassigned">Sin asignar</option>
            {activeMembers.map(m => (
              <option key={m.user_id} value={m.user_id}>
                {m.display_name}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button type="button" className="secondary" onClick={clearFilters}>
              Limpiar filtros
            </button>
          )}

          <button type="button" className="secondary" onClick={exportFiltered}>
            <Download size={17} />
            Exportar CSV
          </button>
        </div>

        <div className="table-scroll">
          <table className="responsive-table">
            <thead>
              <tr>
                <th>ACTIVIDAD</th>
                <th>EQUIPO</th>
                <th>FECHA</th>
                <th>ESTADO</th>
                <th>ACCIONES</th>
              </tr>
            </thead>
            <tbody>
              {filteredTasks.map(t => {
                const assigneeName = memberName(t.assignee_id);
                const overdue = t.status !== 'Completada' && t.due < today;
                const nextStatus = NEXT_STATUS[t.status] || 'Pendiente';
                const quickLabel =
                  t.status === 'Pendiente'
                    ? `Iniciar ${t.name}`
                    : t.status === 'En progreso'
                    ? `Completar ${t.name}`
                    : `Reabrir ${t.name}`;
                const QuickIcon =
                  t.status === 'Pendiente' ? Play : t.status === 'En progreso' ? Check : RotateCcw;

                return (
                  <tr key={t.id}>
                    <td data-label="Actividad">
                      <div className="strong-cell">{t.name}</div>
                      <small className="muted">
                        {t.category}
                        {t.zone ? ` · ${t.zone}` : ''}
                      </small>
                      {t.notes && <small className="task-notes">{t.notes}</small>}
                    </td>
                    <td data-label="Equipo">
                      {t.team}
                      <small className="task-detail">
                        {assigneeName} · {t.priority || 'Media'}
                      </small>
                    </td>
                    <td data-label="Fecha">
                      <div>{fmt(t.due)}</div>
                      {overdue && <small className="overdue-badge">Vencida</small>}
                    </td>
                    <td data-label="Estado">
                      <span
                        className={
                          'status ' +
                          (t.status === 'Completada'
                            ? 'active'
                            : t.status === 'En progreso'
                            ? 'progress'
                            : 'pending')
                        }
                      >
                        {t.status}
                      </span>
                    </td>
                    <td data-label="Acciones">
                      <div className="action-icons">
                        {canWrite && (
                          <button
                            type="button"
                            className="iconbtn"
                            title={`Cambiar estado a ${nextStatus}`}
                            aria-label={quickLabel}
                            onClick={() => onQuickStatus(t, nextStatus)}
                          >
                            <QuickIcon size={16} />
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!canWrite}
                          className="iconbtn"
                          title="Editar"
                          aria-label={'Editar ' + t.name}
                          onClick={() => onEdit(t)}
                        >
                          <Pencil size={17} />
                        </button>
                        <button
                          type="button"
                          disabled={!canDelete}
                          className="iconbtn danger"
                          title="Eliminar"
                          aria-label={'Eliminar ' + t.name}
                          onClick={() => onDelete(t)}
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {tasks.length === 0 && (
            <div className="empty">Todavía no tienes actividades. Crea la primera.</div>
          )}
          {tasks.length > 0 && filteredTasks.length === 0 && (
            <div className="empty">No hay actividades que coincidan con los filtros.</div>
          )}
        </div>

        <div className="table-footer">
          Mostrando {filteredTasks.length} de {tasks.length} actividades
        </div>
      </section>
    </>
  );
}
