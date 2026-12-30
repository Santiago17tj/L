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
  ShieldCheck,
  RotateCcw,
  MessageCircle,
  ListChecks,
} from 'lucide-react';

const isClosed = status => status === 'Completada' || status === 'Verificada';

function addDays(isoDate, days) {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function Activities({
  tasks,
  teams,
  zones = [],
  members,
  currentUserId,
  canWrite,
  canDelete,
  canVerify = false,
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
  const [bitacoraRange, setBitacoraRange] = useState('week');

  const activeMembers = members.filter(m => m.active);
  const memberName = id => members.find(m => m.user_id === id)?.display_name || 'Sin asignar';

  const openCount = tasks.filter(t => !isClosed(t.status)).length;
  const completedCount = tasks.filter(t => t.status === 'Completada').length;
  const verifiedCount = tasks.filter(t => t.status === 'Verificada').length;
  const overdueCount = tasks.filter(t => !isClosed(t.status) && t.due < today).length;

  const weekEnd = addDays(today, 6);
  const monthPrefix = today.slice(0, 7);
  const bitacoraTasks = tasks
    .filter(t => {
      if (bitacoraRange === 'week') {
        return (t.due >= today && t.due <= weekEnd) || (!isClosed(t.status) && t.due < today);
      }
      if (bitacoraRange === 'month') {
        return String(t.due || '').startsWith(monthPrefix) || (!isClosed(t.status) && t.due < today);
      }
      return false;
    })
    .sort((a, b) => a.due.localeCompare(b.due));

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
      const hay = `${t.name} ${t.category || ''} ${t.team} ${t.zone || ''} ${t.notes || ''} ${memberName(t.assignee_id)}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    if (statusFilter === 'Abiertas' && isClosed(t.status)) return false;
    else if (statusFilter === 'Vencidas' && (isClosed(t.status) || t.due >= today)) return false;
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

  function nextActionFor(task) {
    if (task.status === 'Pendiente') {
      return { next: 'En progreso', label: 'Iniciar', Icon: Play };
    }
    if (task.status === 'En progreso') {
      return { next: 'Completada', label: 'Completar', Icon: Check };
    }
    if (task.status === 'Completada') {
      if (canVerify) {
        return { next: 'Verificada', label: 'Verificar', Icon: ShieldCheck };
      }
      return { next: 'Pendiente', label: 'Reabrir', Icon: RotateCcw };
    }
    if (canVerify) {
      return { next: 'Pendiente', label: 'Reabrir', Icon: RotateCcw };
    }
    return null;
  }

  function statusClass(status) {
    if (status === 'Verificada') return 'verified';
    if (status === 'Completada') return 'active';
    if (status === 'En progreso') return 'progress';
    return 'pending';
  }

  function whatsappUrl(task) {
    const lines = [
      `Actividad Nexo Gestión: ${task.name}`,
      `Fecha: ${fmt(task.due)}`,
      `Equipo: ${task.team}`,
      task.zone ? `Comuna / Zona: ${task.zone}` : null,
      `Responsable: ${memberName(task.assignee_id)}`,
      `Prioridad: ${task.priority || 'Media'}`,
      `Estado: ${task.status}`,
      task.notes ? `Notas: ${task.notes}` : null,
    ].filter(Boolean);
    return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
  }

  function exportFiltered() {
    const rows = filteredTasks.map(t => ({
      ...t,
      category_label: t.category || '',
      assignee_name: memberName(t.assignee_id),
      priority_label: t.priority || 'Media',
      zone_label: t.zone || '',
      notes_text: t.notes || '',
    }));
    downloadCSV(
      rows,
      [
        ['Actividad', 'name'],
        ['Categoría', 'category_label'],
        ['Equipo', 'team'],
        ['Comuna / Zona', 'zone_label'],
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
          <p>Bitácora semanal/mensual, responsables, verificación y seguimiento.</p>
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
        <span>
          <ShieldCheck size={17} />
          {verifiedCount} verificadas
        </span>
        {overdueCount > 0 && (
          <span className="summary-alert">
            <AlertTriangle size={17} />
            {overdueCount} vencidas
          </span>
        )}
      </div>

      <section className="panel bitacora-panel" aria-label="Bitácora de actividades">
        <div className="bitacora-head">
          <div>
            <h2>
              <ListChecks size={18} /> Bitácora{' '}
              {bitacoraRange === 'week' ? 'de esta semana' : bitacoraRange === 'month' ? 'de este mes' : ''}
            </h2>
            <p>Mini-lista rápida ordenada por fecha para controlar el cumplimiento y verificar.</p>
          </div>
          <div className="bitacora-tabs" role="tablist" aria-label="Periodo de bitácora">
            <button
              type="button"
              className={bitacoraRange === 'week' ? 'active' : ''}
              onClick={() => setBitacoraRange('week')}
            >
              Esta semana
            </button>
            <button
              type="button"
              className={bitacoraRange === 'month' ? 'active' : ''}
              onClick={() => setBitacoraRange('month')}
            >
              Este mes
            </button>
            <button
              type="button"
              className={bitacoraRange === 'hidden' ? 'active' : ''}
              onClick={() => setBitacoraRange('hidden')}
            >
              Ocultar
            </button>
          </div>
        </div>

        {bitacoraRange !== 'hidden' && (
          <div className="bitacora-list">
            {bitacoraTasks.length === 0 ? (
              <p className="empty" style={{ padding: '16px 0' }}>
                No hay actividades programadas para este periodo.
              </p>
            ) : (
              bitacoraTasks.map(t => {
                const overdue = !isClosed(t.status) && t.due < today;
                const action = canWrite ? nextActionFor(t) : null;
                return (
                  <div className={`bitacora-item ${isClosed(t.status) ? 'done' : ''}`} key={t.id}>
                    <span className={`bitacora-date ${overdue ? 'late' : ''}`}>
                      {fmt(t.due)}
                    </span>
                    <div className="bitacora-info">
                      <strong>{t.name}</strong>
                      <small>
                        {t.team}
                        {t.zone ? ` · ${t.zone}` : ''} · {memberName(t.assignee_id)}
                        {overdue ? ' · Vencida' : ''}
                      </small>
                    </div>
                    <span className={`status ${statusClass(t.status)}`}>{t.status}</span>
                    {action && (
                      <button
                        type="button"
                        className="secondary bitacora-btn"
                        aria-label={`Bitácora ${action.label} ${t.name}`}
                        onClick={() => onQuickStatus(t, action.next)}
                      >
                        <action.Icon size={14} /> {action.label}
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </section>

      <section className="panel table-panel">
        <div className="toolbar filter-toolbar">
          <div className="searchbox">
            <Search size={18} />
            <input
              placeholder="Buscar actividad, categoría, comuna o notas..."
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
            <option value="Verificada">Verificada</option>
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
            <option value="">Todas las comunas</option>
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
                const overdue = !isClosed(t.status) && t.due < today;
                const action = canWrite ? nextActionFor(t) : null;
                return (
                  <tr key={t.id}>
                    <td data-label="Actividad">
                      <strong>{t.name}</strong>
                      <small className="block muted">
                        {t.category || 'Sin categoría'}
                        {t.zone ? ` · ${t.zone}` : ''}
                      </small>
                      {t.notes && <small className="task-notes">{t.notes}</small>}
                    </td>
                    <td data-label="Equipo">
                      {t.team}
                      <small className="task-detail">
                        {memberName(t.assignee_id)} · {t.priority || 'Media'}
                      </small>
                    </td>
                    <td data-label="Fecha">
                      <div>{fmt(t.due)}</div>
                      {overdue && <span className="overdue-badge">Vencida</span>}
                    </td>
                    <td data-label="Estado">
                      <span className={`status ${statusClass(t.status)}`}>{t.status}</span>
                    </td>
                    <td data-label="Acciones">
                      <div className="action-icons">
                        {action && (
                          <button
                            className="iconbtn"
                            title={`Marcar como ${action.next}`}
                            aria-label={`${action.label} ${t.name}`}
                            onClick={() => onQuickStatus(t, action.next)}
                          >
                            <action.Icon size={16} />
                          </button>
                        )}
                        <a
                          className="iconbtn"
                          title="Avisar por WhatsApp"
                          aria-label={`Notificar por WhatsApp ${t.name}`}
                          href={whatsappUrl(t)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <MessageCircle size={16} />
                        </a>
                        {canWrite && (
                          <button
                            className="iconbtn"
                            title="Editar"
                            aria-label={`Editar ${t.name}`}
                            onClick={() => onEdit(t)}
                          >
                            <Pencil size={16} />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            className="iconbtn danger"
                            title="Eliminar"
                            aria-label={`Eliminar ${t.name}`}
                            onClick={() => onDelete(t)}
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filteredTasks.length === 0 && (
            <div className="empty">No encontramos actividades con estos filtros.</div>
          )}
        </div>
        <div className="table-footer">
          Mostrando {filteredTasks.length} de {tasks.length} actividades
        </div>
      </section>
    </>
  );
}
